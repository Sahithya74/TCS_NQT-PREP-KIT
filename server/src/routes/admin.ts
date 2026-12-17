/**
 * Admin CMS API. Every route requires an admin token (RBAC via requireAdmin).
 * Anything created or edited here is marked source='admin' so re-running the
 * seed script never overwrites it.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';
import { mockTemplateSchema, notesSchema, questionInput } from '../lib/contentSchemas.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { lessonSchema } from '../lib/lessonSchema.js';
import { slugify } from '../lib/slug.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const r = Router();
r.use('/admin', requireAuth, requireAdmin);

const idParam = (v: unknown) => parse(z.coerce.number().int().positive(), v);

async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const out = await fn(c);
    await c.commit();
    return out;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

/* ---------- Overview ---------- */

r.get('/admin/overview', ah(async (_req, res) => {
  const [[counts]] = await pool.query<RowDataPacket[]>(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE role_id=1) AS students,
      (SELECT COUNT(DISTINCT user_id) FROM student_analytics WHERE day >= CURDATE() - INTERVAL 6 DAY) AS activeWeek,
      (SELECT COUNT(*) FROM subjects) AS subjects,
      (SELECT COUNT(*) FROM topics) AS topics,
      (SELECT COUNT(*) FROM topics WHERE notes IS NOT NULL) AS topicsWithNotes,
      (SELECT COUNT(*) FROM lessons) AS lessons,
      (SELECT COUNT(*) FROM questions) AS questions,
      (SELECT COUNT(*) FROM questions WHERE source='admin') AS adminQuestions,
      (SELECT COUNT(*) FROM question_attempts) AS attempts,
      (SELECT COALESCE(ROUND(100*AVG(is_correct)),0) FROM question_attempts) AS accuracy,
      (SELECT COUNT(*) FROM test_attempts) AS testsTaken`);
  const [hardest] = await pool.query<RowDataPacket[]>(`
    SELECT t.id, t.title, s.title AS subjectTitle, COUNT(*) AS attempts, ROUND(100*AVG(qa.is_correct)) AS accuracy, COUNT(DISTINCT qa.user_id) AS students
    FROM question_attempts qa JOIN questions q ON q.id=qa.question_id JOIN topics t ON t.id=q.topic_id JOIN subjects s ON s.id=t.subject_id
    GROUP BY t.id HAVING attempts >= 5 ORDER BY accuracy ASC LIMIT 8`);
  const [gaps] = await pool.query<RowDataPacket[]>(`
    SELECT s.title, COUNT(t.id) AS topics, SUM(t.notes IS NOT NULL) AS withNotes,
      SUM(EXISTS(SELECT 1 FROM lessons l WHERE l.topic_id=t.id)) AS withLesson,
      SUM((SELECT COUNT(*) FROM questions q WHERE q.topic_id=t.id) >= 4) AS withQuestions
    FROM subjects s JOIN topics t ON t.subject_id=s.id GROUP BY s.id ORDER BY s.sort_order`);
  const num = (o: RowDataPacket) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && k !== 'title' && k !== 'subjectTitle' ? Number(v) : v]));
  res.json({ counts: num(counts), hardestTopics: hardest.map(num), coverage: gaps.map(num) });
}));

/* ---------- Subjects & topics ---------- */

r.get('/admin/subjects', ah(async (_req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT s.id, s.slug, s.title, s.section, s.description, s.source, COUNT(t.id) AS topicCount
    FROM subjects s LEFT JOIN topics t ON t.subject_id=s.id GROUP BY s.id ORDER BY s.sort_order`);
  res.json({ subjects: rows.map((s) => ({ ...s, topicCount: Number(s.topicCount) })) });
}));

r.patch('/admin/subjects/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const b = parse(z.object({ title: z.string().trim().min(2).max(120), description: z.string().trim().max(1000) }), req.body);
  const [out] = await pool.query<ResultSetHeader>("UPDATE subjects SET title=?, description=?, source='admin' WHERE id=?", [b.title, b.description, id]);
  if (!out.affectedRows) throw new HttpError(404, 'Subject not found');
  res.json({ ok: true });
}));

r.get('/admin/subjects/:id/topics', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT t.id, t.slug, t.title, t.level, t.est_minutes AS estMinutes, t.source, t.notes IS NOT NULL AS hasNotes,
      (SELECT l.id FROM lessons l WHERE l.topic_id=t.id) AS lessonId,
      (SELECT COUNT(*) FROM questions q WHERE q.topic_id=t.id) AS questionCount
    FROM topics t WHERE t.subject_id=? ORDER BY t.sort_order, t.id`, [id]);
  res.json({ topics: rows.map((t) => ({ ...t, hasNotes: !!t.hasNotes, questionCount: Number(t.questionCount) })) });
}));

const topicBody = z.object({
  title: z.string().trim().min(2).max(150),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  estMinutes: z.number().int().min(1).max(240),
  notes: notesSchema.nullable().optional(),
});

r.get('/admin/topics/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [[t]] = await pool.query<RowDataPacket[]>(`
    SELECT t.id, t.subject_id AS subjectId, t.slug, t.title, t.level, t.est_minutes AS estMinutes, t.notes, t.source, s.title AS subjectTitle
    FROM topics t JOIN subjects s ON s.id=t.subject_id WHERE t.id=?`, [id]);
  if (!t) throw new HttpError(404, 'Topic not found');
  res.json({ topic: t });
}));

r.post('/admin/topics', ah(async (req, res) => {
  const b = parse(topicBody.extend({ subjectId: z.number().int().positive() }), req.body);
  const slug = slugify(b.title);
  const [[dupe]] = await pool.query<RowDataPacket[]>('SELECT id FROM topics WHERE subject_id=? AND slug=?', [b.subjectId, slug]);
  if (dupe) throw new HttpError(409, 'A topic with this title already exists in the subject');
  const [[{ next }]] = await pool.query<RowDataPacket[]>('SELECT COALESCE(MAX(sort_order),-1)+1 AS next FROM topics WHERE subject_id=?', [b.subjectId]);
  const [ins] = await pool.query<ResultSetHeader>(
    "INSERT INTO topics (subject_id, slug, title, level, est_minutes, notes, sort_order, source) VALUES (?,?,?,?,?,?,?,'admin')",
    [b.subjectId, slug, b.title, b.level, b.estMinutes, b.notes ? JSON.stringify(b.notes) : null, next]);
  res.status(201).json({ id: ins.insertId, slug });
}));

r.put('/admin/topics/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const b = parse(topicBody, req.body);
  // The slug stays fixed so existing links and the seed's topic matching keep working.
  const [out] = await pool.query<ResultSetHeader>(
    "UPDATE topics SET title=?, level=?, est_minutes=?, notes=?, source='admin' WHERE id=?",
    [b.title, b.level, b.estMinutes, b.notes ? JSON.stringify(b.notes) : null, id]);
  if (!out.affectedRows) throw new HttpError(404, 'Topic not found');
  res.json({ ok: true });
}));

r.delete('/admin/topics/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [[t]] = await pool.query<RowDataPacket[]>(`
    SELECT source, (SELECT COUNT(*) FROM questions WHERE topic_id=t.id) AS qs, (SELECT COUNT(*) FROM lessons WHERE topic_id=t.id) AS ls FROM topics t WHERE id=?`, [id]);
  if (!t) throw new HttpError(404, 'Topic not found');
  if (t.source !== 'admin') throw new HttpError(409, 'Syllabus topics come from content/syllabus.json. Remove them there instead.');
  if (Number(t.qs) || Number(t.ls)) throw new HttpError(409, 'Delete this topic’s lesson and questions first.');
  await pool.query('DELETE FROM topics WHERE id=?', [id]);
  res.json({ ok: true });
}));

/* ---------- Lessons ---------- */

r.get('/admin/lessons', ah(async (_req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT l.id, l.title, l.source, l.duration_sec AS durationSec, t.id AS topicId, t.title AS topicTitle, s.title AS subjectTitle,
      (SELECT COUNT(*) FROM lesson_scenes ls WHERE ls.lesson_id=l.id) AS scenes,
      (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.lesson_id=l.id AND lp.completed=1) AS completions
    FROM lessons l JOIN topics t ON t.id=l.topic_id JOIN subjects s ON s.id=t.subject_id ORDER BY s.sort_order, t.sort_order`);
  res.json({ lessons: rows.map((l) => ({ ...l, scenes: Number(l.scenes), completions: Number(l.completions) })) });
}));

/** Lesson in the same JSON shape as content/lessons/*.json, ready to edit. */
r.get('/admin/lessons/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [[l]] = await pool.query<RowDataPacket[]>(`
    SELECT l.title, l.summary, l.duration_sec AS durationSec, l.video_url AS videoUrl, t.slug AS topic, s.slug AS subject
    FROM lessons l JOIN topics t ON t.id=l.topic_id JOIN subjects s ON s.id=t.subject_id WHERE l.id=?`, [id]);
  if (!l) throw new HttpError(404, 'Lesson not found');
  const [scenes] = await pool.query<RowDataPacket[]>('SELECT type, narration, payload FROM lesson_scenes WHERE lesson_id=? ORDER BY position', [id]);
  const lesson = {
    subject: l.subject, topic: l.topic, title: l.title, summary: l.summary ?? '', durationSec: l.durationSec,
    ...(l.videoUrl ? { videoUrl: l.videoUrl } : {}),
    scenes: scenes.map((s) => ({ type: s.type, narration: String(s.narration).split('\n'), ...(s.payload as object) })),
  };
  res.json({ lesson });
}));

r.post('/admin/lessons/validate', ah(async (req, res) => {
  const parsed = lessonSchema.safeParse(req.body);
  if (parsed.success) return res.json({ ok: true, scenes: parsed.data.scenes.length, segments: parsed.data.scenes.reduce((a, s) => a + s.narration.length, 0) });
  res.json({ ok: false, issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
}));

/** Create or replace the lesson for a topic (one lesson per topic). */
r.put('/admin/lessons', ah(async (req, res) => {
  const l = parse(lessonSchema, req.body);
  const [[topic]] = await pool.query<RowDataPacket[]>(
    'SELECT t.id FROM topics t JOIN subjects s ON s.id=t.subject_id WHERE s.slug=? AND t.slug=?', [l.subject, l.topic]);
  if (!topic) throw new HttpError(400, `Unknown topic ${l.subject}/${l.topic}`);
  const id = await tx(async (c) => {
    await c.query(
      `INSERT INTO lessons (topic_id, title, summary, duration_sec, video_url, source) VALUES (?,?,?,?,?,'admin')
       ON DUPLICATE KEY UPDATE title=VALUES(title), summary=VALUES(summary), duration_sec=VALUES(duration_sec), video_url=VALUES(video_url), source='admin'`,
      [topic.id, l.title, l.summary, l.durationSec ?? 150, l.videoUrl ?? null]);
    const [[{ id }]] = await c.query<RowDataPacket[]>('SELECT id FROM lessons WHERE topic_id=?', [topic.id]);
    await c.query('DELETE FROM lesson_scenes WHERE lesson_id=?', [id]);
    for (const [i, sc] of l.scenes.entries()) {
      const { type, narration, ...payload } = sc;
      await c.query('INSERT INTO lesson_scenes (lesson_id, position, type, narration, payload) VALUES (?,?,?,?,?)',
        [id, i, type, narration.join('\n'), JSON.stringify(payload)]);
    }
    // Saved progress could point past the last scene of a shorter lesson.
    await c.query('UPDATE lesson_progress SET last_scene=LEAST(last_scene, ?) WHERE lesson_id=?', [l.scenes.length - 1, id]);
    return id as number;
  });
  res.json({ id });
}));

r.delete('/admin/lessons/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [out] = await pool.query<ResultSetHeader>('DELETE FROM lessons WHERE id=?', [id]);
  if (!out.affectedRows) throw new HttpError(404, 'Lesson not found');
  res.json({ ok: true });
}));

/* ---------- Questions ---------- */

r.get('/admin/questions', ah(async (req, res) => {
  const q = parse(z.object({
    topicId: z.coerce.number().int().positive().optional(),
    subjectId: z.coerce.number().int().positive().optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
  }), req.query);
  const where: string[] = [];
  const params: unknown[] = [];
  if (q.topicId) { where.push('q.topic_id=?'); params.push(q.topicId); }
  if (q.subjectId) { where.push('t.subject_id=?'); params.push(q.subjectId); }
  if (q.search) { where.push('q.statement LIKE ?'); params.push(`%${q.search.replace(/[%_\\]/g, '\\$&')}%`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const size = 25;
  const [[{ total }]] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM questions q JOIN topics t ON t.id=q.topic_id ${w}`, params);
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT q.id, q.type, q.difficulty, q.source, LEFT(q.statement, 160) AS statement, t.title AS topicTitle, s.title AS subjectTitle,
      (SELECT COUNT(*) FROM question_attempts qa WHERE qa.question_id=q.id) AS attempts,
      (SELECT ROUND(100*AVG(qa.is_correct)) FROM question_attempts qa WHERE qa.question_id=q.id) AS accuracy
    FROM questions q JOIN topics t ON t.id=q.topic_id JOIN subjects s ON s.id=t.subject_id ${w}
    ORDER BY s.sort_order, t.sort_order, q.id LIMIT ? OFFSET ?`, [...params, size, (q.page - 1) * size]);
  res.json({
    total: Number(total), page: q.page, pageSize: size,
    questions: rows.map((x) => ({ ...x, attempts: Number(x.attempts), accuracy: x.accuracy === null ? null : Number(x.accuracy) })),
  });
}));

r.get('/admin/questions/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [[q]] = await pool.query<RowDataPacket[]>(`
    SELECT q.id, q.topic_id AS topicId, t.subject_id AS subjectId, q.type, q.difficulty, q.statement, q.code, q.correct_answer AS answer, q.explanation, q.source
    FROM questions q JOIN topics t ON t.id=q.topic_id WHERE q.id=?`, [id]);
  if (!q) throw new HttpError(404, 'Question not found');
  const [opts] = await pool.query<RowDataPacket[]>('SELECT text FROM question_options WHERE question_id=? ORDER BY position', [id]);
  res.json({ question: { ...q, options: opts.map((o) => o.text) } });
}));

async function saveQuestion(id: number | null, body: unknown) {
  const q = parse(questionInput, body);
  const [[topic]] = await pool.query<RowDataPacket[]>('SELECT id FROM topics WHERE id=?', [q.topicId]);
  if (!topic) throw new HttpError(400, 'Unknown topic');
  return tx(async (c) => {
    let qid = id;
    if (qid) {
      const [out] = await c.query<ResultSetHeader>(
        "UPDATE questions SET topic_id=?, type=?, statement=?, code=?, correct_answer=?, explanation=?, difficulty=?, source='admin' WHERE id=?",
        [q.topicId, q.type, q.statement, q.code || null, q.answer, q.explanation, q.difficulty, qid]);
      if (!out.affectedRows) throw new HttpError(404, 'Question not found');
      await c.query('DELETE FROM question_options WHERE question_id=?', [qid]);
    } else {
      const [ins] = await c.query<ResultSetHeader>(
        "INSERT INTO questions (topic_id, source, type, statement, code, correct_answer, explanation, difficulty) VALUES (?, 'admin', ?,?,?,?,?,?)",
        [q.topicId, q.type, q.statement, q.code || null, q.answer, q.explanation, q.difficulty]);
      qid = ins.insertId;
    }
    for (const [i, o] of q.options.entries())
      await c.query('INSERT INTO question_options (question_id, position, text) VALUES (?,?,?)', [qid, i, o]);
    return qid;
  });
}

r.post('/admin/questions', ah(async (req, res) => res.status(201).json({ id: await saveQuestion(null, req.body) })));
r.put('/admin/questions/:id', ah(async (req, res) => res.json({ id: await saveQuestion(idParam(req.params.id), req.body) })));

r.delete('/admin/questions/:id', ah(async (req, res) => {
  const id = idParam(req.params.id);
  const [out] = await pool.query<ResultSetHeader>('DELETE FROM questions WHERE id=?', [id]);
  if (!out.affectedRows) throw new HttpError(404, 'Question not found');
  res.json({ ok: true });
}));

/* ---------- Mock template ---------- */

r.get('/admin/mock-template', ah(async (_req, res) => {
  const [[row]] = await pool.query<RowDataPacket[]>("SELECT id, config, source FROM tests WHERE level='mock' ORDER BY id LIMIT 1");
  const [subjects] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug, s.title, (SELECT COUNT(*) FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.subject_id=s.id) AS questions
    FROM subjects s ORDER BY s.sort_order`);
  res.json({ template: row?.config ?? null, source: row?.source ?? null, subjects: subjects.map((s) => ({ ...s, questions: Number(s.questions) })) });
}));

r.put('/admin/mock-template', ah(async (req, res) => {
  const t = parse(mockTemplateSchema, req.body);
  const slugs = t.sections.flatMap((s) => s.subjects ?? []);
  if (slugs.length) {
    const [found] = await pool.query<RowDataPacket[]>('SELECT slug FROM subjects WHERE slug IN (?)', [slugs]);
    const known = new Set(found.map((f) => f.slug));
    const missing = slugs.filter((s) => !known.has(s));
    if (missing.length) throw new HttpError(400, `Unknown subject: ${missing.join(', ')}`);
  }
  const [[row]] = await pool.query<RowDataPacket[]>("SELECT id FROM tests WHERE level='mock' ORDER BY id LIMIT 1");
  if (row) await pool.query("UPDATE tests SET title=?, duration_min=?, config=?, source='admin' WHERE id=?", [t.title, t.durationMin, JSON.stringify(t), row.id]);
  else await pool.query("INSERT INTO tests (title, level, duration_min, config, source) VALUES (?, 'mock', ?, ?, 'admin')", [t.title, t.durationMin, JSON.stringify(t)]);
  res.json({ ok: true });
}));

/* ---------- Students (read-only) ---------- */

r.get('/admin/students', ah(async (req, res) => {
  const q = parse(z.object({ search: z.string().max(100).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
  const size = 25;
  const like = q.search ? `%${q.search.replace(/[%_\\]/g, '\\$&')}%` : null;
  const w = like ? 'AND (u.name LIKE ? OR u.email LIKE ?)' : '';
  const params = like ? [like, like] : [];
  const [[{ total }]] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM users u WHERE u.role_id=1 ${w}`, params);
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT u.id, u.name, u.email, u.created_at AS joinedAt,
      (SELECT MAX(day) FROM student_analytics sa WHERE sa.user_id=u.id) AS lastActive,
      (SELECT COALESCE(SUM(seconds_spent),0) FROM student_analytics sa WHERE sa.user_id=u.id) AS seconds,
      (SELECT COUNT(*) FROM question_attempts qa WHERE qa.user_id=u.id) AS questions,
      (SELECT ROUND(100*AVG(is_correct)) FROM question_attempts qa WHERE qa.user_id=u.id) AS accuracy,
      (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id=u.id AND lp.completed=1) AS lessonsDone,
      (SELECT COUNT(*) FROM test_attempts ta WHERE ta.user_id=u.id) AS tests
    FROM users u WHERE u.role_id=1 ${w} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`, [...params, size, (q.page - 1) * size]);
  res.json({
    total: Number(total), page: q.page, pageSize: size,
    students: rows.map((s) => ({
      id: s.id, name: s.name, email: s.email, joinedAt: s.joinedAt, lastActive: s.lastActive,
      minutes: Math.round(Number(s.seconds) / 60), questions: Number(s.questions),
      accuracy: s.accuracy === null ? null : Number(s.accuracy), lessonsDone: Number(s.lessonsDone), tests: Number(s.tests),
    })),
  });
}));

export default r;
