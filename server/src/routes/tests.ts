import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { displayAnswer, isCorrect } from '../lib/grading.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { answerKey, publicQuestions, recordAttempts } from '../lib/questions.js';
import { requireAuth } from '../middleware/auth.js';

const r = Router();

interface MockSection { key: string; name: string; part?: string; minutes: number; questions: number; subjects?: string[]; type?: 'coding' }
interface MockTemplate { title: string; durationMin: number; source?: string; disclaimer?: string; sections: MockSection[] }
interface SessionSection { key: string; name: string; part?: string; minutes: number | null; ids: number[]; coding?: number[] }
interface Session { purpose: 'test'; kind: string; label: string; testId: number | null; timing: 'overall' | 'sectional'; totalSec: number; sections: SessionSection[] }

const secret = () => process.env.JWT_SECRET!;

async function mockTemplate(): Promise<{ id: number; config: MockTemplate } | null> {
  const [[row]] = await pool.query<RowDataPacket[]>("SELECT id, config FROM tests WHERE level='mock' ORDER BY id LIMIT 1");
  return row ? { id: row.id, config: row.config as MockTemplate } : null;
}

async function pickIds(where: string, params: unknown[], limit: number): Promise<number[]> {
  const [rows] = await pool.query<RowDataPacket[]>(`SELECT q.id FROM questions q JOIN topics t ON t.id=q.topic_id JOIN subjects s ON s.id=t.subject_id WHERE ${where} ORDER BY RAND() LIMIT ?`, [...params, limit]);
  return rows.map((x) => x.id);
}

r.get('/tests/catalog', ah(async (_req, res) => {
  const tpl = await mockTemplate();
  const [subjects] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug, s.title, COUNT(q.id) AS questionCount FROM subjects s
    LEFT JOIN topics t ON t.subject_id=s.id LEFT JOIN questions q ON q.topic_id=t.id GROUP BY s.id ORDER BY s.sort_order`);
  const [topics] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug AS subject, t.slug, t.title, COUNT(q.id) AS questionCount FROM topics t JOIN subjects s ON s.id=t.subject_id
    JOIN questions q ON q.topic_id=t.id GROUP BY t.id ORDER BY s.sort_order, t.sort_order`);
  const [[coding]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM coding_problems');
  const count = new Map(subjects.map((s) => [s.slug, Number(s.questionCount)]));
  res.json({
    mock: tpl && {
      ...tpl.config,
      sections: tpl.config.sections.map((s) => ({
        ...s, available: s.type === 'coding' ? Number(coding.n) : (s.subjects ?? []).reduce((a, x) => a + (count.get(x) ?? 0), 0),
      })),
    },
    subjects: subjects.map((s) => ({ slug: s.slug, title: s.title, questionCount: Number(s.questionCount) })),
    topics: topics.map((t) => ({ ...t, questionCount: Number(t.questionCount) })),
  });
}));

const startSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('topic'), subject: z.string(), topic: z.string(), count: z.number().int().min(3).max(30).default(10), difficulty: z.enum(['all', 'easy', 'medium', 'hard']).default('all') }),
  z.object({ kind: z.literal('subject'), subject: z.string(), count: z.number().int().min(5).max(50).default(20) }),
  z.object({ kind: z.literal('sectional'), section: z.string() }),
  z.object({ kind: z.literal('mock') }),
]);

r.post('/tests/start', ah(async (req, res) => {
  const body = parse(startSchema, req.body);
  let session: Session;
  const notes: string[] = [];

  if (body.kind === 'topic') {
    const [[t]] = await pool.query<RowDataPacket[]>('SELECT t.id, t.title FROM topics t JOIN subjects s ON s.id=t.subject_id WHERE s.slug=? AND t.slug=?', [body.subject, body.topic]);
    if (!t) throw new HttpError(404, 'Topic not found');
    const ids = await pickIds(`q.topic_id=? ${body.difficulty === 'all' ? '' : 'AND q.difficulty=?'}`, body.difficulty === 'all' ? [t.id] : [t.id, body.difficulty], body.count);
    const minutes = Math.max(3, ids.length);
    session = { purpose: 'test', kind: 'topic', label: `Topic test: ${t.title}`, testId: null, timing: 'overall', totalSec: minutes * 60, sections: [{ key: 'main', name: t.title, minutes, ids }] };
  } else if (body.kind === 'subject') {
    const [[s]] = await pool.query<RowDataPacket[]>('SELECT title FROM subjects WHERE slug=?', [body.subject]);
    if (!s) throw new HttpError(404, 'Subject not found');
    const ids = await pickIds('s.slug=?', [body.subject], body.count);
    const minutes = Math.max(5, ids.length);
    session = { purpose: 'test', kind: 'subject', label: `Subject test: ${s.title}`, testId: null, timing: 'overall', totalSec: minutes * 60, sections: [{ key: 'main', name: s.title, minutes, ids }] };
  } else {
    const tpl = await mockTemplate();
    if (!tpl) throw new HttpError(404, 'No mock template configured. Run the seed script.');
    const wanted = body.kind === 'sectional'
      ? tpl.config.sections.filter((s) => s.key === body.section && s.type !== 'coding')
      : tpl.config.sections;
    if (!wanted.length) throw new HttpError(404, 'Section not found');
    const sections: SessionSection[] = [];
    for (const sec of wanted) {
      if (sec.type === 'coding') {
        const [rows] = await pool.query<RowDataPacket[]>('SELECT id FROM coding_problems ORDER BY RAND() LIMIT ?', [sec.questions]);
        if (!rows.length) { notes.push(`${sec.name} was skipped because no coding problems are loaded yet.`); continue; }
        sections.push({ key: sec.key, name: sec.name, part: sec.part, minutes: sec.minutes, ids: [], coding: rows.map((x) => x.id) });
        continue;
      }
      const ids = await pickIds('s.slug IN (?)', [sec.subjects ?? []], sec.questions);
      if (!ids.length) { notes.push(`${sec.name} was skipped because no questions are loaded for it yet.`); continue; }
      if (ids.length < sec.questions) notes.push(`${sec.name}: ${ids.length} of ${sec.questions} questions available so far.`);
      sections.push({ key: sec.key, name: sec.name, part: sec.part, minutes: sec.minutes, ids });
    }
    if (!sections.length) throw new HttpError(409, 'Not enough questions are loaded to build this test yet.');
    const totalSec = sections.reduce((a, s) => a + (s.minutes ?? 0) * 60, 0);
    session = {
      purpose: 'test', kind: body.kind, testId: tpl.id, timing: 'sectional', totalSec, sections,
      label: body.kind === 'mock' ? tpl.config.title : `Sectional test: ${sections[0].name}`,
    };
  }

  const qCount = session.sections.reduce((a, s) => a + s.ids.length + (s.coding?.length ?? 0), 0);
  if (!qCount) throw new HttpError(409, 'No questions are available for this selection yet.');

  const allIds = session.sections.flatMap((s) => s.ids);
  const questions = new Map((await publicQuestions(allIds)).map((q) => [q.id, q]));
  const codingIds = session.sections.flatMap((s) => s.coding ?? []);
  const [problems] = codingIds.length
    ? await pool.query<RowDataPacket[]>('SELECT id, title, difficulty, description, samples, starter_code AS starter FROM coding_problems WHERE id IN (?)', [codingIds])
    : [[] as RowDataPacket[]];
  const probById = new Map(problems.map((p) => [p.id, p]));

  const token = jwt.sign(session, secret(), { expiresIn: session.totalSec + 6 * 3600 });
  res.json({
    token, kind: session.kind, label: session.label, timing: session.timing, totalSec: session.totalSec, notes,
    sections: session.sections.map((s) => ({
      key: s.key, name: s.name, part: s.part, minutes: s.minutes,
      questions: s.ids.map((id) => questions.get(id)).filter(Boolean),
      coding: (s.coding ?? []).map((id) => probById.get(id)).filter(Boolean),
    })),
  });
}));

const submitSchema = z.object({
  token: z.string(),
  answers: z.record(z.string(), z.union([z.string().max(255), z.number(), z.array(z.string().max(200)).max(10)])).default({}),
  coding: z.record(z.string(), z.object({ language: z.string().max(10), code: z.string().max(20000) })).default({}),
  secondsTaken: z.number().int().min(0).max(24 * 3600),
});

/** Grades a session's questions and builds the per-question review. */
async function gradeSession(session: Session, answers: Record<string, unknown>) {
  const ids = session.sections.flatMap((s) => s.ids);
  const key = await answerKey(ids);
  const pub = new Map((await publicQuestions(ids)).map((q) => [q.id, q]));
  const review: Record<string, unknown>[] = [];
  const sections = session.sections.map((s) => {
    let score = 0;
    for (const id of s.ids) {
      const k = key.get(id);
      if (!k) continue;
      const answer = answers[String(id)];
      const answered = answer !== undefined && answer !== '' && !(Array.isArray(answer) && answer.every((x) => !x));
      const correct = answered && isCorrect(k.type, k.stored, k.options, answer);
      if (correct) score++;
      review.push({
        section: s.key, question: pub.get(id), answer: answered ? answer : null, answered, correct,
        correctAnswer: displayAnswer(k.type, k.stored, k.options), correctValue: k.type === 'mcq' || k.type === 'logic' ? Number(k.stored) : null, explanation: k.explanation,
      });
    }
    return { key: s.key, name: s.name, part: s.part, score, total: s.ids.length, coding: s.coding?.length ?? 0 };
  });
  return { sections, review };
}

async function codingReview(session: Session, coding: Record<string, { language: string; code: string }>) {
  const ids = session.sections.flatMap((s) => s.coding ?? []);
  if (!ids.length) return [];
  const [rows] = await pool.query<RowDataPacket[]>('SELECT id, title, solution_explanation AS solution FROM coding_problems WHERE id IN (?)', [ids]);
  return rows.map((p) => ({ id: p.id, title: p.title, solution: p.solution, submitted: coding[String(p.id)] ?? null }));
}

r.post('/tests/submit', ah(async (req, res) => {
  const body = parse(submitSchema, req.body);
  let session: Session;
  try {
    session = jwt.verify(body.token, secret()) as Session;
  } catch {
    throw new HttpError(400, 'This test session is invalid or has expired. Please start a new test.');
  }
  if (session.purpose !== 'test') throw new HttpError(400, 'Invalid test session');

  const { sections, review } = await gradeSession(session, body.answers);
  const score = sections.reduce((a, s) => a + s.score, 0);
  const total = sections.reduce((a, s) => a + s.total, 0);
  const secondsTaken = Math.min(body.secondsTaken, session.totalSec);
  let attemptId: number | null = null;

  if (req.user) {
    const [ins] = await pool.query<ResultSetHeader>(
      'INSERT INTO test_attempts (user_id, test_id, label, score, total, seconds_taken, detail) VALUES (?,?,?,?,?,?,?)',
      [req.user.id, session.testId, session.label, score, total, secondsTaken,
        JSON.stringify({ kind: session.kind, timing: session.timing, totalSec: session.totalSec, sections, answers: body.answers, sessionSections: session.sections.map((s) => ({ key: s.key, name: s.name, part: s.part, ids: s.ids, coding: s.coding })) })]);
    attemptId = ins.insertId;
    // Only answered questions count as attempts; skipped ones are not treated as mistakes.
    await recordAttempts(req.user.id, review.filter((x) => x.answered).map((x) => ({ questionId: (x.question as { id: number }).id, answer: x.answer, correct: x.correct as boolean })), attemptId);
    for (const [pid, c] of Object.entries(body.coding)) {
      if (!c.code.trim()) continue;
      await pool.query('INSERT INTO coding_submissions (user_id, problem_id, language, code, simulated, passed) VALUES (?,?,?,?,1,0)', [req.user.id, Number(pid), c.language, c.code]);
    }
  }

  res.json({ attemptId, label: session.label, kind: session.kind, score, total, secondsTaken, sections, review, coding: await codingReview(session, body.coding) });
}));

r.get('/tests/attempts', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT id, label, score, total, seconds_taken AS secondsTaken, created_at AS createdAt FROM test_attempts WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.user!.id]);
  res.json({ attempts: rows });
}));

r.get('/tests/attempts/:id', requireAuth, ah(async (req, res) => {
  const [[a]] = await pool.query<RowDataPacket[]>('SELECT * FROM test_attempts WHERE id=? AND user_id=?', [Number(req.params.id), req.user!.id]);
  if (!a) throw new HttpError(404, 'Result not found');
  const d = a.detail as { kind: string; timing: 'overall' | 'sectional'; totalSec: number; answers: Record<string, unknown>; sessionSections: SessionSection[] };
  const session: Session = { purpose: 'test', kind: d.kind, label: a.label, testId: a.test_id, timing: d.timing, totalSec: d.totalSec, sections: d.sessionSections };
  const { sections, review } = await gradeSession(session, d.answers);
  res.json({ attemptId: a.id, label: a.label, kind: d.kind, score: a.score, total: a.total, secondsTaken: a.seconds_taken, createdAt: a.created_at, sections, review, coding: await codingReview(session, {}) });
}));

export default r;
