/**
 * Loads educational content from /content into MySQL. Idempotent: re-running
 * updates seeded rows in place (matched by slug / content key) and never touches
 * rows created or edited in the admin CMS (source = 'admin').
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from './pool.js';
import { slugify } from '../lib/slug.js';
import { lessonSchema } from '../lib/lessonSchema.js';
import { notesSchema, questionInput } from '../lib/contentSchemas.js';

const root = path.resolve('../content');
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const jsonFiles = (dir: string) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f)) : [];
const LEVEL: Record<string, string> = { b: 'beginner', i: 'intermediate', a: 'advanced' };

const topicId = new Map<string, number>(); // "subject/topic" -> id

/** ON DUPLICATE KEY UPDATE clause that leaves admin-owned rows untouched. */
const keepAdmin = (cols: string[]) => cols.map((c) => `${c}=IF(source='admin', ${c}, VALUES(${c}))`).join(', ');

async function seedSyllabus() {
  const { subjects } = readJson(path.join(root, 'syllabus.json'));
  const notes: Record<string, Record<string, unknown>> = {};
  for (const f of jsonFiles(path.join(root, 'notes'))) Object.assign(notes, { [path.basename(f, '.json')]: readJson(f) });

  for (const [si, s] of subjects.entries()) {
    await pool.query(
      `INSERT INTO subjects (slug, title, section, description, icon, sort_order, source) VALUES (?,?,?,?,?,?,'seed')
       ON DUPLICATE KEY UPDATE ${keepAdmin(['title', 'section', 'description', 'icon', 'sort_order'])}`,
      [s.slug, s.title, s.section, s.description, s.icon, si]);
    const [[{ id: subjectId }]] = await pool.query<RowDataPacket[]>('SELECT id FROM subjects WHERE slug=?', [s.slug]);
    for (const [ti, [title, lvl, mins]] of s.topics.entries()) {
      const slug = slugify(title);
      const n = notes[s.slug]?.[slug];
      await pool.query(
        `INSERT INTO topics (subject_id, slug, title, level, est_minutes, notes, sort_order, source) VALUES (?,?,?,?,?,?,?,'seed')
         ON DUPLICATE KEY UPDATE ${keepAdmin(['title', 'level', 'est_minutes', 'notes', 'sort_order'])}`,
        [subjectId, slug, title, LEVEL[lvl], mins, n ? JSON.stringify(n) : null, ti]);
      const [[{ id }]] = await pool.query<RowDataPacket[]>('SELECT id FROM topics WHERE subject_id=? AND slug=?', [subjectId, slug]);
      topicId.set(`${s.slug}/${slug}`, id);
    }
  }
  // Catch typos in notes files: every key must be a real topic and match the notes schema.
  for (const [subject, bySlug] of Object.entries(notes)) {
    for (const [slug, n] of Object.entries(bySlug)) {
      if (!topicId.has(`${subject}/${slug}`)) throw new Error(`notes/${subject}.json: unknown topic "${slug}"`);
      const ok = notesSchema.safeParse(n);
      if (!ok.success) throw new Error(`notes/${subject}.json ${slug}: ${ok.error.issues[0].path.join('.')} ${ok.error.issues[0].message}`);
    }
  }
  console.log(`syllabus: ${subjects.length} subjects, ${topicId.size} topics`);
}

const tid = (subject: string, topic: string) => {
  const id = topicId.get(`${subject}/${topic}`);
  if (!id) throw new Error(`Unknown topic ${subject}/${topic}`);
  return id;
};

async function seedLessons() {
  const files = jsonFiles(path.join(root, 'lessons'));
  for (const f of files) {
    const parsed = lessonSchema.safeParse(readJson(f));
    if (!parsed.success) {
      const i = parsed.error.issues[0];
      throw new Error(`${path.basename(f)}: ${i.path.join('.')} ${i.message}`);
    }
    const l = parsed.data;
    const topic = tid(l.subject, l.topic);
    const [[existing]] = await pool.query<RowDataPacket[]>('SELECT source FROM lessons WHERE topic_id=?', [topic]);
    if (existing?.source === 'admin') { console.log(`  skipped ${path.basename(f)} (edited in admin)`); continue; }
    await pool.query(
      `INSERT INTO lessons (topic_id, title, summary, duration_sec, video_url, source) VALUES (?,?,?,?,?,'seed')
       ON DUPLICATE KEY UPDATE title=VALUES(title), summary=VALUES(summary), duration_sec=VALUES(duration_sec), video_url=VALUES(video_url)`,
      [topic, l.title, l.summary, l.durationSec ?? 150, l.videoUrl ?? null]);
    const [[{ id }]] = await pool.query<RowDataPacket[]>('SELECT id FROM lessons WHERE topic_id=?', [topic]);
    await pool.query('DELETE FROM lesson_scenes WHERE lesson_id=?', [id]);
    for (const [i, sc] of l.scenes.entries()) {
      const { type, narration, ...payload } = sc;
      await pool.query(
        'INSERT INTO lesson_scenes (lesson_id, position, type, narration, payload) VALUES (?,?,?,?,?)',
        [id, i, type, narration.join('\n'), JSON.stringify(payload)]);
    }
  }
  console.log(`lessons: ${files.length}`);
}

/** Stable identity for a seeded question: explicit "key", else a hash of its statement. */
const questionKey = (q: { key?: string; statement: string }) =>
  q.key ?? crypto.createHash('sha1').update(q.statement.trim()).digest('hex').slice(0, 20);

async function seedQuestions() {
  let count = 0;
  for (const f of jsonFiles(path.join(root, 'questions'))) {
    const { subject, topics } = readJson(f);
    for (const [topicSlug, qs] of Object.entries<any[]>(topics)) {
      const topic = tid(subject, topicSlug);
      const keys: string[] = [];
      for (const q of qs) {
        const check = questionInput.safeParse({
          topicId: topic, type: q.type ?? 'mcq', difficulty: q.difficulty ?? 'easy', statement: q.statement,
          code: q.code ?? null, options: q.options ?? [], answer: String(q.answer), explanation: q.explanation,
        });
        if (!check.success) {
          const i = check.error.issues[0];
          throw new Error(`${path.basename(f)} ${topicSlug}: "${String(q.statement).slice(0, 50)}…" ${i.path.join('.')}: ${i.message}`);
        }
        const key = questionKey(q);
        keys.push(key);
        const [[existing]] = await pool.query<RowDataPacket[]>('SELECT source FROM questions WHERE topic_id=? AND content_key=?', [topic, key]);
        if (existing?.source === 'admin') continue; // edited in admin: keep the admin's version
        await pool.query(
          `INSERT INTO questions (topic_id, content_key, source, type, statement, code, correct_answer, explanation, difficulty) VALUES (?,?,'seed',?,?,?,?,?,?)
           ON DUPLICATE KEY UPDATE type=VALUES(type), statement=VALUES(statement), code=VALUES(code), correct_answer=VALUES(correct_answer), explanation=VALUES(explanation), difficulty=VALUES(difficulty)`,
          [topic, key, q.type ?? 'mcq', q.statement, q.code ?? null, String(q.answer), q.explanation, q.difficulty ?? 'easy']);
        const [[{ id }]] = await pool.query<RowDataPacket[]>('SELECT id FROM questions WHERE topic_id=? AND content_key=?', [topic, key]);
        await pool.query('DELETE FROM question_options WHERE question_id=?', [id]);
        for (const [i, o] of (q.options ?? []).entries())
          await pool.query('INSERT INTO question_options (question_id, position, text) VALUES (?,?,?)', [id, i, o]);
        count++;
      }
      // Remove only seeded questions that were dropped from the file; admin-created ones stay.
      await pool.query("DELETE FROM questions WHERE topic_id=? AND source='seed' AND (content_key IS NULL OR content_key NOT IN (?))", [topic, keys.length ? keys : ['']]);
    }
  }
  console.log(`questions: ${count}`);
}

async function seedFlashcards() {
  const p = path.join(root, 'flashcards.json');
  if (!fs.existsSync(p)) return;
  const cards: { category: string; front: string; back: string }[] = readJson(p);
  for (const c of cards)
    await pool.query("INSERT INTO flashcards (category, front, back, source) VALUES (?,?,?,'seed') ON DUPLICATE KEY UPDATE back=VALUES(back)", [c.category, c.front, c.back]);
  // Remove seeded cards no longer in the file (reviews of kept cards are preserved).
  const [existing] = await pool.query<RowDataPacket[]>("SELECT id, category, front FROM flashcards WHERE source='seed'");
  const wanted = new Set(cards.map((c) => c.category + ' >> ' + c.front));
  for (const e of existing) if (!wanted.has(e.category + ' >> ' + e.front)) await pool.query('DELETE FROM flashcards WHERE id=?', [e.id]);
  console.log(`flashcards: ${cards.length}`);
}

async function seedCoding() {
  const p = path.join(root, 'coding.json');
  if (!fs.existsSync(p)) return;
  const probs = readJson(p);
  for (const c of probs) {
    await pool.query(
      `INSERT INTO coding_problems (slug, title, difficulty, tags, description, samples, hints, solution_explanation, starter_code) VALUES (?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE title=VALUES(title), difficulty=VALUES(difficulty), tags=VALUES(tags), description=VALUES(description), samples=VALUES(samples), hints=VALUES(hints), solution_explanation=VALUES(solution_explanation), starter_code=VALUES(starter_code)`,
      [c.slug, c.title, c.difficulty, c.tags.join(','), c.description, JSON.stringify(c.samples), JSON.stringify(c.hints ?? []), c.solution, JSON.stringify(c.starter ?? {})]);
  }
  console.log(`coding problems: ${probs.length}`);
}

async function seedMockTemplate() {
  const p = path.join(root, 'mock-template.json');
  if (!fs.existsSync(p)) return;
  const t = readJson(p);
  const [rows] = await pool.query<RowDataPacket[]>("SELECT id, source FROM tests WHERE level='mock' ORDER BY id LIMIT 1");
  if (rows[0]?.source === 'admin') return console.log('mock template: kept (edited in admin)');
  if (rows.length) await pool.query('UPDATE tests SET title=?, duration_min=?, config=? WHERE id=?', [t.title, t.durationMin, JSON.stringify(t), rows[0].id]);
  else await pool.query("INSERT INTO tests (title, level, duration_min, config, source) VALUES (?, 'mock', ?, ?, 'seed')", [t.title, t.durationMin, JSON.stringify(t)]);
  console.log('mock template: ok');
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return console.log('admin: skipped (set ADMIN_EMAIL and ADMIN_PASSWORD to create one)');
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role_id) VALUES ('Admin', ?, ?, 2)
     ON DUPLICATE KEY UPDATE role_id=2, password_hash=VALUES(password_hash)`, [email.toLowerCase(), hash]);
  console.log(`admin: ${email}`);
}

try {
  await seedSyllabus();
  await seedLessons();
  await seedQuestions();
  await seedFlashcards();
  await seedCoding();
  await seedMockTemplate();
  await seedAdmin();
} finally {
  await pool.end();
}
