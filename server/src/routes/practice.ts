import { Router } from 'express';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { displayAnswer, isCorrect } from '../lib/grading.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { answerKey, publicQuestions, recordAttempts } from '../lib/questions.js';

const r = Router();

const answerSchema = z.union([z.string().max(255), z.number(), z.array(z.string().max(200)).max(10)]);

/** Topic practice set (answers are never included). */
r.get('/practice/:subject/:topic', ah(async (req, res) => {
  const q = parse(z.object({
    difficulty: z.enum(['easy', 'medium', 'hard', 'all']).default('all'),
    count: z.coerce.number().int().min(1).max(50).default(50),
  }), req.query);
  const [[topic]] = await pool.query<RowDataPacket[]>(
    'SELECT t.id, t.title, s.title AS subjectTitle FROM topics t JOIN subjects s ON s.id=t.subject_id WHERE s.slug=? AND t.slug=?', [req.params.subject, req.params.topic]);
  if (!topic) throw new HttpError(404, 'Topic not found');
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id FROM questions WHERE topic_id=? ${q.difficulty === 'all' ? '' : 'AND difficulty=?'}
     ORDER BY FIELD(difficulty,'easy','medium','hard'), id LIMIT ?`,
    q.difficulty === 'all' ? [topic.id, q.count] : [topic.id, q.difficulty, q.count]);
  res.json({ topic: { title: topic.title, subjectTitle: topic.subjectTitle }, questions: await publicQuestions(rows.map((x) => x.id)) });
}));

/** Check one answer. Reveals the correct answer and explanation only after submission. */
r.post('/questions/:id/check', ah(async (req, res) => {
  const id = Number(req.params.id);
  const { answer } = parse(z.object({ answer: answerSchema }), req.body);
  const key = (await answerKey([id])).get(id);
  if (!key) throw new HttpError(404, 'Question not found');
  const correct = isCorrect(key.type, key.stored, key.options, answer);
  if (req.user) await recordAttempts(req.user.id, [{ questionId: id, answer, correct }]);
  res.json({ correct, correctAnswer: displayAnswer(key.type, key.stored, key.options), correctValue: key.type === 'mcq' || key.type === 'logic' ? Number(key.stored) : null, explanation: key.explanation });
}));

export default r;
