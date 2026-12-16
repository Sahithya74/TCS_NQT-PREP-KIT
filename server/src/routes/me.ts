import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const r = Router();

/** Consecutive active days ending today (or yesterday, so the streak survives until tonight). */
export function computeStreak(days: string[], today = new Date()): number {
  const set = new Set(days);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const cur = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  if (!set.has(key(cur))) cur.setUTCDate(cur.getUTCDate() - 1);
  let n = 0;
  while (set.has(key(cur))) { n++; cur.setUTCDate(cur.getUTCDate() - 1); }
  return n;
}

r.get('/me/summary', requireAuth, ah(async (req, res) => {
  const uid = req.user!.id;
  const [[counts]] = await pool.query<RowDataPacket[]>(`
    SELECT
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id=? AND completed=1) AS lessonsCompleted,
      (SELECT COUNT(*) FROM lessons) AS totalLessons,
      (SELECT COUNT(*) FROM question_attempts WHERE user_id=?) AS questionsAttempted,
      (SELECT COALESCE(SUM(is_correct),0) FROM question_attempts WHERE user_id=?) AS correct,
      (SELECT FLOOR(COALESCE(SUM(seconds_spent),0) / 60) FROM student_analytics WHERE user_id=? AND day=CURDATE()) AS todayMinutes,
      (SELECT daily_goal_minutes FROM users WHERE id=?) AS dailyGoal`, [uid, uid, uid, uid, uid]);

  const [days] = await pool.query<RowDataPacket[]>(
    "SELECT DATE_FORMAT(day, '%Y-%m-%d') AS d FROM student_analytics WHERE user_id=? AND day >= CURDATE() - INTERVAL 400 DAY", [uid]);

  const [continueLearning] = await pool.query<RowDataPacket[]>(`
    SELECT l.id AS lessonId, l.title, t.slug AS topicSlug, s.slug AS subjectSlug, s.title AS subjectTitle, lp.last_scene AS lastScene,
      (SELECT COUNT(*) FROM lesson_scenes ls WHERE ls.lesson_id = l.id) AS totalScenes
    FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id JOIN topics t ON t.id = l.topic_id JOIN subjects s ON s.id = t.subject_id
    WHERE lp.user_id=? AND lp.completed=0 ORDER BY lp.updated_at DESC LIMIT 3`, [uid]);

  const [weakTopics] = await pool.query<RowDataPacket[]>(`
    SELECT t.slug AS topicSlug, t.title, s.slug AS subjectSlug, s.title AS subjectTitle,
      ROUND(100 * AVG(qa.is_correct)) AS accuracy, COUNT(*) AS attempts
    FROM question_attempts qa JOIN questions q ON q.id = qa.question_id JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id
    WHERE qa.user_id=? GROUP BY t.id HAVING attempts >= 3 AND accuracy < 70 ORDER BY accuracy ASC LIMIT 4`, [uid]);

  const [recentTests] = await pool.query<RowDataPacket[]>(
    'SELECT id, label, score, total, created_at AS createdAt FROM test_attempts WHERE user_id=? ORDER BY created_at DESC LIMIT 5', [uid]);

  const attempted = Number(counts.questionsAttempted);
  res.json({
    lessonsCompleted: Number(counts.lessonsCompleted),
    totalLessons: Number(counts.totalLessons),
    questionsAttempted: attempted,
    accuracy: attempted ? Math.round((100 * Number(counts.correct)) / attempted) : null,
    todayMinutes: Number(counts.todayMinutes ?? 0),
    dailyGoal: Number(counts.dailyGoal),
    streak: computeStreak(days.map((d) => d.d)),
    continueLearning: continueLearning.map((c) => ({ ...c, totalScenes: Number(c.totalScenes) })),
    weakTopics: weakTopics.map((w) => ({ ...w, accuracy: Number(w.accuracy), attempts: Number(w.attempts) })),
    recentTests,
  });
}));

/** Public list of available micro-lessons (used for recommendations, also for guests). */
r.get('/lessons', ah(async (req, res) => {
  const uid = req.user?.id ?? 0;
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT l.id, l.title, l.summary, l.duration_sec AS durationSec, t.slug AS topicSlug, t.title AS topicTitle, t.level,
      s.slug AS subjectSlug, s.title AS subjectTitle, COALESCE(lp.completed, 0) AS completed
    FROM lessons l JOIN topics t ON t.id = l.topic_id JOIN subjects s ON s.id = t.subject_id
    LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
    ORDER BY FIELD(t.level,'beginner','intermediate','advanced'), s.sort_order, t.sort_order`, [uid]);
  res.json({ lessons: rows.map((l) => ({ ...l, completed: !!l.completed })) });
}));

export default r;
