import { Router } from 'express';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const r = Router();

r.get('/subjects', ah(async (req, res) => {
  const uid = req.user?.id ?? 0;
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT s.id, s.slug, s.title, s.section, s.description, s.icon,
      COUNT(t.id) AS topicCount,
      SUM(CASE WHEN lp.completed = 1 THEN 1 ELSE 0 END) AS completedCount
    FROM subjects s
    LEFT JOIN topics t ON t.subject_id = s.id
    LEFT JOIN lessons l ON l.topic_id = t.id
    LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
    GROUP BY s.id ORDER BY s.sort_order`, [uid]);
  res.json({ subjects: rows.map((s) => ({ ...s, topicCount: Number(s.topicCount), completedCount: Number(s.completedCount ?? 0) })) });
}));

r.get('/subjects/:slug', ah(async (req, res) => {
  const uid = req.user?.id ?? 0;
  const [[subject]] = await pool.query<RowDataPacket[]>('SELECT id, slug, title, section, description, icon FROM subjects WHERE slug=?', [req.params.slug]);
  if (!subject) throw new HttpError(404, 'Subject not found');
  const [topics] = await pool.query<RowDataPacket[]>(`
    SELECT t.id, t.slug, t.title, t.level, t.est_minutes AS estMinutes, (t.notes IS NOT NULL) AS hasNotes,
      l.id AS lessonId, COALESCE(lp.completed, 0) AS completed,
      (SELECT ROUND(100 * AVG(qa.is_correct)) FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
        WHERE q.topic_id = t.id AND qa.user_id = ?) AS accuracy,
      (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS questionCount
    FROM topics t
    LEFT JOIN lessons l ON l.topic_id = t.id
    LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
    WHERE t.subject_id = ? ORDER BY t.sort_order`, [uid, uid, subject.id]);
  res.json({
    subject,
    topics: topics.map((t) => ({ ...t, hasNotes: !!t.hasNotes, completed: !!t.completed, accuracy: t.accuracy === null ? null : Number(t.accuracy), questionCount: Number(t.questionCount) })),
  });
}));

r.get('/subjects/:subject/topics/:topic', ah(async (req, res) => {
  const [[topic]] = await pool.query<RowDataPacket[]>(`
    SELECT t.id, t.slug, t.title, t.level, t.est_minutes AS estMinutes, t.notes, s.slug AS subjectSlug, s.title AS subjectTitle,
      l.id AS lessonId, l.title AS lessonTitle, l.summary AS lessonSummary, l.duration_sec AS lessonDurationSec,
      (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS questionCount
    FROM topics t JOIN subjects s ON s.id = t.subject_id LEFT JOIN lessons l ON l.topic_id = t.id
    WHERE s.slug = ? AND t.slug = ?`, [req.params.subject, req.params.topic]);
  if (!topic) throw new HttpError(404, 'Topic not found');
  res.json({ topic: { ...topic, questionCount: Number(topic.questionCount) } });
}));

r.get('/lessons/:id', ah(async (req, res) => {
  const id = Number(req.params.id);
  const [[lesson]] = await pool.query<RowDataPacket[]>(`
    SELECT l.id, l.title, l.summary, l.duration_sec AS durationSec, l.video_url AS videoUrl,
      t.slug AS topicSlug, t.title AS topicTitle, s.slug AS subjectSlug
    FROM lessons l JOIN topics t ON t.id = l.topic_id JOIN subjects s ON s.id = t.subject_id WHERE l.id = ?`, [id]);
  if (!lesson) throw new HttpError(404, 'Lesson not found');
  const [scenes] = await pool.query<RowDataPacket[]>(
    'SELECT position, type, narration, caption, audio_url AS audioUrl, payload FROM lesson_scenes WHERE lesson_id=? ORDER BY position', [id]);
  let progress = null;
  if (req.user) {
    const [[p]] = await pool.query<RowDataPacket[]>('SELECT last_scene AS lastScene, completed FROM lesson_progress WHERE user_id=? AND lesson_id=?', [req.user.id, id]);
    progress = p ? { lastScene: p.lastScene, completed: !!p.completed } : null;
  }
  res.json({ lesson: { ...lesson, scenes: scenes.map((s) => ({ ...s.payload, type: s.type, narration: s.narration, caption: s.caption, audioUrl: s.audioUrl })) }, progress });
}));

r.post('/lessons/:id/progress', requireAuth, ah(async (req, res) => {
  const body = parse(z.object({
    lastScene: z.number().int().min(0).max(100),
    completed: z.boolean(),
    secondsSpent: z.number().int().min(0).max(3600).default(0),
  }), req.body);
  const id = Number(req.params.id);
  const uid = req.user!.id;
  const [[prev]] = await pool.query<RowDataPacket[]>('SELECT completed FROM lesson_progress WHERE user_id=? AND lesson_id=?', [uid, id]);
  await pool.query(`
    INSERT INTO lesson_progress (user_id, lesson_id, last_scene, completed, seconds_spent) VALUES (?,?,?,?,?)
    ON DUPLICATE KEY UPDATE last_scene=VALUES(last_scene), completed=GREATEST(completed, VALUES(completed)), seconds_spent=seconds_spent+VALUES(seconds_spent)`,
    [uid, id, body.lastScene, body.completed ? 1 : 0, body.secondsSpent]);
  const newlyDone = body.completed && !prev?.completed ? 1 : 0;
  await pool.query(`
    INSERT INTO student_analytics (user_id, day, minutes_spent, lessons_done) VALUES (?, CURDATE(), ?, ?)
    ON DUPLICATE KEY UPDATE minutes_spent=minutes_spent+VALUES(minutes_spent), lessons_done=lessons_done+VALUES(lessons_done)`,
    [uid, Math.round(body.secondsSpent / 60), newlyDone]);
  res.json({ ok: true });
}));

export default r;
