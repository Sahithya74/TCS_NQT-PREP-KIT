import { Router } from 'express';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { publicQuestions } from '../lib/questions.js';
import { requireAuth } from '../middleware/auth.js';

const r = Router();

/** Questions whose most recent attempt was wrong, most-repeated mistakes first. */
async function mistakeRows(uid: number, limit = 200) {
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT qa.question_id AS id, SUM(qa.is_correct = 0) AS wrongCount, MAX(qa.created_at) AS lastAt,
      t.slug AS topicSlug, t.title AS topicTitle, s.slug AS subjectSlug, s.title AS subjectTitle
    FROM question_attempts qa
    JOIN questions q ON q.id = qa.question_id JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id
    WHERE qa.user_id = ?
    GROUP BY qa.question_id
    HAVING SUBSTRING_INDEX(GROUP_CONCAT(qa.is_correct ORDER BY qa.created_at DESC, qa.id DESC), ',', 1) = '0'
    ORDER BY wrongCount DESC, lastAt DESC LIMIT ?`, [uid, limit]);
  return rows.map((x) => ({
    id: x.id as number, wrongCount: Number(x.wrongCount), topicSlug: x.topicSlug as string, topicTitle: x.topicTitle as string,
    subjectSlug: x.subjectSlug as string, subjectTitle: x.subjectTitle as string,
  }));
}

r.get('/revision', requireAuth, ah(async (req, res) => {
  const uid = req.user!.id;
  const mistakes = await mistakeRows(uid);
  const [weakTopics] = await pool.query<RowDataPacket[]>(`
    SELECT t.slug AS topicSlug, t.title, s.slug AS subjectSlug, s.title AS subjectTitle,
      ROUND(100 * AVG(qa.is_correct)) AS accuracy, COUNT(*) AS attempts
    FROM question_attempts qa JOIN questions q ON q.id = qa.question_id JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id
    WHERE qa.user_id=? GROUP BY t.id HAVING attempts >= 3 AND accuracy < 70 ORDER BY accuracy ASC LIMIT 10`, [uid]);
  const [incomplete] = await pool.query<RowDataPacket[]>(`
    SELECT l.id AS lessonId, l.title, t.slug AS topicSlug, s.slug AS subjectSlug, s.title AS subjectTitle, lp.last_scene AS lastScene
    FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id JOIN topics t ON t.id = l.topic_id JOIN subjects s ON s.id = t.subject_id
    WHERE lp.user_id=? AND lp.completed=0 ORDER BY lp.updated_at DESC`, [uid]);
  const [[fc]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS due FROM flashcard_reviews WHERE user_id=? AND known=0', [uid]);
  const [difficult] = await pool.query<RowDataPacket[]>(`
    SELECT t.slug AS topicSlug, t.title, s.slug AS subjectSlug, s.title AS subjectTitle
    FROM bookmarks b JOIN topics t ON t.id = b.ref_id JOIN subjects s ON s.id = t.subject_id
    WHERE b.user_id=? AND b.kind='topic' ORDER BY b.created_at DESC`, [uid]);
  res.json({
    mistakes: { count: mistakes.length, repeated: mistakes.filter((m) => m.wrongCount >= 2).length, byTopic: groupByTopic(mistakes) },
    weakTopics: weakTopics.map((w) => ({ ...w, accuracy: Number(w.accuracy), attempts: Number(w.attempts) })),
    incompleteLessons: incomplete,
    flashcardsDue: Number(fc.due),
    difficultTopics: difficult,
  });
}));

function groupByTopic(rows: { topicSlug: string; topicTitle: string; subjectSlug: string; subjectTitle: string; wrongCount: number }[]) {
  const m = new Map<string, { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string; count: number }>();
  for (const x of rows) {
    const k = `${x.subjectSlug}/${x.topicSlug}`;
    const cur = m.get(k) ?? { topicSlug: x.topicSlug, title: x.topicTitle, subjectSlug: x.subjectSlug, subjectTitle: x.subjectTitle, count: 0 };
    cur.count++;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

/** Mistake revision set: previously-wrong questions (no answers). */
r.get('/revision/mistakes', requireAuth, ah(async (req, res) => {
  const { topic } = parse(z.object({ topic: z.string().optional() }), req.query);
  const rows = (await mistakeRows(req.user!.id, 50)).filter((m) => !topic || `${m.subjectSlug}/${m.topicSlug}` === topic);
  res.json({ topic: { title: 'Mistake revision', subjectTitle: 'Revision Centre' }, questions: await publicQuestions(rows.map((m) => m.id)) });
}));

/**
 * Notes-based revision. mode=quick → recap points, concept → concept + key terms,
 * formula → formulas. scope=mine limits to topics the student has studied or practised.
 */
r.get('/revision/notes', ah(async (req, res) => {
  const { mode, scope, subject } = parse(z.object({
    mode: z.enum(['quick', 'concept', 'formula']).default('quick'),
    scope: z.enum(['mine', 'all']).default('all'),
    subject: z.string().optional(),
  }), req.query);
  const uid = req.user?.id ?? 0;
  const mine = scope === 'mine' && uid
    ? `AND (EXISTS (SELECT 1 FROM lessons l JOIN lesson_progress lp ON lp.lesson_id=l.id WHERE l.topic_id=t.id AND lp.user_id=${Number(uid)})
         OR EXISTS (SELECT 1 FROM question_attempts qa JOIN questions q ON q.id=qa.question_id WHERE q.topic_id=t.id AND qa.user_id=${Number(uid)}))`
    : '';
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT t.slug AS topicSlug, t.title, s.slug AS subjectSlug, s.title AS subjectTitle, t.notes
    FROM topics t JOIN subjects s ON s.id = t.subject_id
    WHERE t.notes IS NOT NULL ${subject ? 'AND s.slug = ?' : ''} ${mine}
    ORDER BY s.sort_order, t.sort_order`, subject ? [subject] : []);
  const pick = (n: Record<string, unknown>) =>
    mode === 'quick' ? { recap: n.recap ?? [] }
      : mode === 'formula' ? { formulas: n.formulas ?? [] }
      : { concept: n.concept ?? n.intro, definitions: n.definitions ?? [] };
  const items = rows
    .map((x) => ({ topicSlug: x.topicSlug, title: x.title, subjectSlug: x.subjectSlug, subjectTitle: x.subjectTitle, ...pick(x.notes ?? {}) }))
    .filter((x) => ('recap' in x ? (x.recap as unknown[]).length : 'formulas' in x ? (x.formulas as unknown[]).length : !!x.concept));
  res.json({ mode, items });
}));

/* ---------- Bookmarks ---------- */

const bmSchema = z.object({ kind: z.enum(['lesson', 'question', 'topic']), refId: z.number().int().positive() });

r.get('/bookmarks', requireAuth, ah(async (req, res) => {
  const uid = req.user!.id;
  const [lessons] = await pool.query<RowDataPacket[]>(`
    SELECT l.id, l.title, t.slug AS topicSlug, s.slug AS subjectSlug, s.title AS subjectTitle FROM bookmarks b
    JOIN lessons l ON l.id=b.ref_id JOIN topics t ON t.id=l.topic_id JOIN subjects s ON s.id=t.subject_id
    WHERE b.user_id=? AND b.kind='lesson' ORDER BY b.created_at DESC`, [uid]);
  const [qrows] = await pool.query<RowDataPacket[]>("SELECT ref_id FROM bookmarks WHERE user_id=? AND kind='question' ORDER BY created_at DESC", [uid]);
  const [ids] = await pool.query<RowDataPacket[]>('SELECT kind, ref_id AS refId FROM bookmarks WHERE user_id=?', [uid]);
  res.json({ lessons, questions: await publicQuestions(qrows.map((q) => q.ref_id)), keys: ids.map((x) => `${x.kind}:${x.refId}`) });
}));

r.post('/bookmarks', requireAuth, ah(async (req, res) => {
  const b = parse(bmSchema, req.body);
  const table = b.kind === 'lesson' ? 'lessons' : b.kind === 'question' ? 'questions' : 'topics';
  const [[exists]] = await pool.query<RowDataPacket[]>(`SELECT id FROM ${table} WHERE id=?`, [b.refId]);
  if (!exists) throw new HttpError(404, 'Item not found');
  await pool.query('INSERT IGNORE INTO bookmarks (user_id, kind, ref_id) VALUES (?,?,?)', [req.user!.id, b.kind, b.refId]);
  res.status(201).json({ ok: true });
}));

r.delete('/bookmarks/:kind/:refId', requireAuth, ah(async (req, res) => {
  const b = parse(bmSchema, { kind: req.params.kind, refId: Number(req.params.refId) });
  await pool.query('DELETE FROM bookmarks WHERE user_id=? AND kind=? AND ref_id=?', [req.user!.id, b.kind, b.refId]);
  res.json({ ok: true });
}));

/* ---------- Flashcards ---------- */

r.get('/flashcards', ah(async (req, res) => {
  const { category, mode } = parse(z.object({ category: z.string().max(60).optional(), mode: z.enum(['all', 'revise']).default('all') }), req.query);
  const uid = req.user?.id ?? 0;
  const [cards] = await pool.query<RowDataPacket[]>(`
    SELECT f.id, f.category, f.front, f.back, fr.known, fr.reviewed_at AS reviewedAt
    FROM flashcards f LEFT JOIN flashcard_reviews fr ON fr.flashcard_id=f.id AND fr.user_id=?
    WHERE 1=1 ${category ? 'AND f.category=?' : ''} ${mode === 'revise' ? 'AND fr.known=0' : ''}
    ORDER BY f.id`, category ? [uid, category] : [uid]);
  const [cats] = await pool.query<RowDataPacket[]>('SELECT category, COUNT(*) AS n FROM flashcards GROUP BY category ORDER BY MIN(id)');
  let reviewedToday = 0;
  if (uid) {
    const [[t]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM flashcard_reviews WHERE user_id=? AND DATE(reviewed_at)=CURDATE()', [uid]);
    reviewedToday = Number(t.n);
  }
  res.json({
    cards: cards.map((c) => ({ id: c.id, category: c.category, front: c.front, back: c.back, status: c.known === null || c.known === undefined ? 'new' : c.known ? 'known' : 'revise' })),
    categories: cats.map((c) => ({ name: c.category, count: Number(c.n) })),
    reviewedToday,
  });
}));

r.post('/flashcards/:id/review', requireAuth, ah(async (req, res) => {
  const { known } = parse(z.object({ known: z.boolean() }), req.body);
  const id = Number(req.params.id);
  const [[c]] = await pool.query<RowDataPacket[]>('SELECT id FROM flashcards WHERE id=?', [id]);
  if (!c) throw new HttpError(404, 'Card not found');
  await pool.query(`INSERT INTO flashcard_reviews (user_id, flashcard_id, known, reviewed_at) VALUES (?,?,?,NOW())
    ON DUPLICATE KEY UPDATE known=VALUES(known), reviewed_at=NOW()`, [req.user!.id, id, known ? 1 : 0]);
  res.json({ ok: true });
}));

export default r;
