import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { seededShuffle, splitPair, type QType } from './grading.js';

export interface PublicQuestion {
  id: number; type: QType; statement: string; code: string | null; difficulty: string
  topic: string; subject: string; options?: string[]; left?: string[]; right?: string[]
}

/** Loads questions by id, stripping answers. Match questions get a shuffled right column. */
export async function publicQuestions(ids: number[]): Promise<PublicQuestion[]> {
  if (!ids.length) return [];
  const [qs] = await pool.query<RowDataPacket[]>(`
    SELECT q.id, q.type, q.statement, q.code, q.difficulty, t.title AS topic, s.title AS subject
    FROM questions q JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id WHERE q.id IN (?)`, [ids]);
  const [opts] = await pool.query<RowDataPacket[]>('SELECT question_id, text FROM question_options WHERE question_id IN (?) ORDER BY question_id, position', [ids]);
  const byQ = new Map<number, string[]>();
  for (const o of opts) byQ.set(o.question_id, [...(byQ.get(o.question_id) ?? []), o.text]);
  const byId = new Map(qs.map((q) => [q.id, q]));
  return ids.filter((id) => byId.has(id)).map((id) => {
    const q = byId.get(id)!;
    const o = byQ.get(id) ?? [];
    const base: PublicQuestion = { id, type: q.type, statement: q.statement, code: q.code, difficulty: q.difficulty, topic: q.topic, subject: q.subject };
    if (q.type === 'match') {
      const pairs = o.map(splitPair);
      return { ...base, left: pairs.map((p) => p[0]), right: seededShuffle(pairs.map((p) => p[1]), id) };
    }
    return o.length ? { ...base, options: o } : base;
  });
}

/** Loads the stored answer data needed for grading. */
export async function answerKey(ids: number[]) {
  if (!ids.length) return new Map<number, { type: QType; stored: string; options: string[]; explanation: string; topicId: number }>();
  const [qs] = await pool.query<RowDataPacket[]>('SELECT id, type, correct_answer, explanation, topic_id FROM questions WHERE id IN (?)', [ids]);
  const [opts] = await pool.query<RowDataPacket[]>('SELECT question_id, text FROM question_options WHERE question_id IN (?) ORDER BY question_id, position', [ids]);
  const byQ = new Map<number, string[]>();
  for (const o of opts) byQ.set(o.question_id, [...(byQ.get(o.question_id) ?? []), o.text]);
  return new Map(qs.map((q) => [q.id as number, { type: q.type as QType, stored: q.correct_answer as string, options: byQ.get(q.id) ?? [], explanation: q.explanation as string, topicId: q.topic_id as number }]));
}

/** Records attempts and daily analytics for a logged-in student. */
export async function recordAttempts(userId: number, rows: { questionId: number; answer: unknown; correct: boolean }[], testAttemptId: number | null = null) {
  if (!rows.length) return;
  await pool.query('INSERT INTO question_attempts (user_id, question_id, test_attempt_id, answer, is_correct) VALUES ?',
    [rows.map((r) => [userId, r.questionId, testAttemptId, r.answer === undefined || r.answer === null ? null : JSON.stringify(r.answer).slice(0, 255), r.correct ? 1 : 0])]);
  const correct = rows.filter((r) => r.correct).length;
  await pool.query(`
    INSERT INTO student_analytics (user_id, day, questions_done, correct) VALUES (?, CURDATE(), ?, ?)
    ON DUPLICATE KEY UPDATE questions_done=questions_done+VALUES(questions_done), correct=correct+VALUES(correct)`, [userId, rows.length, correct]);
}
