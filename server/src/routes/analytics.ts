import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { computeStreak } from './me.js';

const r = Router();

export interface Recommendation { kind: 'practice' | 'lesson' | 'test' | 'revise' | 'start'; title: string; reason: string; href: string }

interface TopicStat { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string; accuracy: number; attempts: number }
interface SubjectStat { slug: string; title: string; topicsTotal: number; topicsStarted: number; attempts: number; accuracy: number | null }

/** Turn the raw numbers into a short, ordered to-do list. Pure so it can be unit-tested. */
export function buildRecommendations(input: {
  weak: TopicStat[];
  continueLesson: { lessonId: number; title: string } | null;
  subjects: SubjectStat[];
  testsTaken: number;
  mocksTaken: number;
  dueFlashcards: number;
  mistakes: number;
}): Recommendation[] {
  const out: Recommendation[] = [];
  for (const w of input.weak.slice(0, 2)) {
    out.push({ kind: 'practice', title: `Practise ${w.title}`, reason: `${w.accuracy}% accuracy over ${w.attempts} questions`, href: `/practice/${w.subjectSlug}/${w.topicSlug}` });
  }
  if (input.continueLesson) {
    out.push({ kind: 'lesson', title: `Finish “${input.continueLesson.title}”`, reason: 'You stopped part-way through this lesson', href: `/lesson/${input.continueLesson.lessonId}` });
  }
  if (input.mistakes >= 5) {
    out.push({ kind: 'revise', title: 'Retry your mistakes', reason: `${input.mistakes} questions you got wrong are waiting`, href: '/revision/mistakes' });
  }
  const untouched = input.subjects.filter((s) => s.topicsStarted === 0);
  if (untouched.length && untouched.length < input.subjects.length) {
    const s = untouched[0];
    out.push({ kind: 'start', title: `Start ${s.title}`, reason: 'You have not tried this section yet', href: `/learn/${s.slug}` });
  }
  if (input.dueFlashcards > 0) {
    out.push({ kind: 'revise', title: 'Review flashcards', reason: `${input.dueFlashcards} cards marked “revise again”`, href: '/flashcards' });
  }
  if (input.testsTaken >= 3 && input.mocksTaken === 0) {
    out.push({ kind: 'test', title: 'Take a full mock test', reason: 'You have done topic tests — try the full exam timing', href: '/tests' });
  } else if (input.testsTaken === 0) {
    out.push({ kind: 'test', title: 'Take your first topic test', reason: 'A short timed test shows where you stand', href: '/tests' });
  }
  return out.slice(0, 5);
}

/** Fill gaps so charts show every day in the window, oldest first. */
export function fillDays<T extends { day: string }>(rows: T[], days: number, empty: (day: string) => T, today = new Date()): T[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const out: T[] = [];
  const base = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(base - i * 86_400_000).toISOString().slice(0, 10);
    out.push(byDay.get(key) ?? empty(key));
  }
  return out;
}

r.get('/me/analytics', requireAuth, ah(async (req, res) => {
  const uid = req.user!.id;

  const [dailyRows] = await pool.query<RowDataPacket[]>(`
    SELECT DATE_FORMAT(day, '%Y-%m-%d') AS day, seconds_spent AS seconds, questions_done AS questions, correct, lessons_done AS lessons
    FROM student_analytics WHERE user_id=? AND day >= CURDATE() - INTERVAL 29 DAY`, [uid]);
  const daily = fillDays(
    dailyRows.map((d) => ({ day: String(d.day), minutes: Math.round(Number(d.seconds) / 60), questions: Number(d.questions), correct: Number(d.correct), lessons: Number(d.lessons) })),
    30, (day) => ({ day, minutes: 0, questions: 0, correct: 0, lessons: 0 }));

  const [[totals]] = await pool.query<RowDataPacket[]>(`
    SELECT
      (SELECT COALESCE(SUM(seconds_spent),0) FROM student_analytics WHERE user_id=?) AS seconds,
      (SELECT COUNT(*) FROM question_attempts WHERE user_id=?) AS questions,
      (SELECT COALESCE(SUM(is_correct),0) FROM question_attempts WHERE user_id=?) AS correct,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id=? AND completed=1) AS lessonsDone,
      (SELECT COUNT(*) FROM lessons) AS lessonsTotal,
      (SELECT COUNT(*) FROM test_attempts WHERE user_id=?) AS testsTaken,
      (SELECT COUNT(*) FROM test_attempts WHERE user_id=? AND JSON_UNQUOTE(JSON_EXTRACT(detail,'$.kind'))='mock') AS mocksTaken,
      (SELECT COUNT(DISTINCT problem_id) FROM coding_submissions WHERE user_id=? AND passed=1) AS codingSolved,
      (SELECT COUNT(*) FROM coding_problems) AS codingTotal,
      (SELECT COUNT(*) FROM flashcard_reviews WHERE user_id=? AND known=1) AS cardsKnown,
      (SELECT COUNT(*) FROM flashcard_reviews WHERE user_id=? AND known=0) AS cardsRevise`,
    [uid, uid, uid, uid, uid, uid, uid, uid, uid, uid]);

  // Per-subject: how many topics the student has touched (lesson progress or any question) and accuracy.
  const [subjectRows] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug, s.title, COUNT(DISTINCT t.id) AS topicsTotal,
      COUNT(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM question_attempts qa JOIN questions q ON q.id=qa.question_id WHERE qa.user_id=? AND q.topic_id=t.id)
        OR EXISTS (SELECT 1 FROM lesson_progress lp JOIN lessons l ON l.id=lp.lesson_id WHERE lp.user_id=? AND l.topic_id=t.id) THEN t.id END) AS topicsStarted
    FROM subjects s JOIN topics t ON t.subject_id = s.id GROUP BY s.id ORDER BY s.sort_order`, [uid, uid]);
  const [subjectAcc] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug, COUNT(*) AS attempts, ROUND(100*AVG(qa.is_correct)) AS accuracy
    FROM question_attempts qa JOIN questions q ON q.id=qa.question_id JOIN topics t ON t.id=q.topic_id JOIN subjects s ON s.id=t.subject_id
    WHERE qa.user_id=? GROUP BY s.id`, [uid]);
  const [subjectTime] = await pool.query<RowDataPacket[]>(`
    SELECT s.slug, SUM(lp.seconds_spent) AS seconds
    FROM lesson_progress lp JOIN lessons l ON l.id=lp.lesson_id JOIN topics t ON t.id=l.topic_id JOIN subjects s ON s.id=t.subject_id
    WHERE lp.user_id=? GROUP BY s.id`, [uid]);
  const accBy = new Map(subjectAcc.map((a) => [a.slug, a]));
  const timeBy = new Map(subjectTime.map((t) => [t.slug, Number(t.seconds)]));
  const subjects = subjectRows.map((s) => {
    const a = accBy.get(s.slug);
    return {
      slug: String(s.slug), title: String(s.title),
      topicsTotal: Number(s.topicsTotal), topicsStarted: Number(s.topicsStarted),
      attempts: a ? Number(a.attempts) : 0, accuracy: a ? Number(a.accuracy) : null,
      lessonMinutes: Math.round((timeBy.get(s.slug) ?? 0) / 60),
    };
  });

  const [topicRows] = await pool.query<RowDataPacket[]>(`
    SELECT t.slug AS topicSlug, t.title, s.slug AS subjectSlug, s.title AS subjectTitle,
      ROUND(100*AVG(qa.is_correct)) AS accuracy, COUNT(*) AS attempts
    FROM question_attempts qa JOIN questions q ON q.id=qa.question_id JOIN topics t ON t.id=q.topic_id JOIN subjects s ON s.id=t.subject_id
    WHERE qa.user_id=? GROUP BY t.id HAVING attempts >= 3`, [uid]);
  const topics: TopicStat[] = topicRows.map((t) => ({
    topicSlug: String(t.topicSlug), title: String(t.title), subjectSlug: String(t.subjectSlug), subjectTitle: String(t.subjectTitle),
    accuracy: Number(t.accuracy), attempts: Number(t.attempts),
  }));
  // Same thresholds as the dashboard and Revision Centre: weak < 70%, strong >= 80%, at least 3 attempts.
  const weak = topics.filter((t) => t.accuracy < 70).sort((a, b) => a.accuracy - b.accuracy).slice(0, 5);
  const strong = topics.filter((t) => t.accuracy >= 80).sort((a, b) => b.accuracy - a.accuracy || b.attempts - a.attempts).slice(0, 5);

  const [testRows] = await pool.query<RowDataPacket[]>(`
    SELECT id, label, score, total, seconds_taken AS secondsTaken, JSON_UNQUOTE(JSON_EXTRACT(detail,'$.kind')) AS kind,
      DATE_FORMAT(created_at, '%Y-%m-%d') AS day
    FROM test_attempts WHERE user_id=? ORDER BY created_at DESC LIMIT 20`, [uid]);
  const tests = testRows.reverse().map((t) => ({
    id: Number(t.id), label: String(t.label), kind: String(t.kind ?? 'topic'), day: String(t.day),
    score: Number(t.score), total: Number(t.total), percent: Number(t.total) ? Math.round((100 * Number(t.score)) / Number(t.total)) : 0,
  }));

  const [[cont]] = await pool.query<RowDataPacket[]>(`
    SELECT l.id AS lessonId, l.title FROM lesson_progress lp JOIN lessons l ON l.id=lp.lesson_id
    WHERE lp.user_id=? AND lp.completed=0 ORDER BY lp.updated_at DESC LIMIT 1`, [uid]);
  const [[mist]] = await pool.query<RowDataPacket[]>(`
    SELECT COUNT(DISTINCT qa.question_id) AS n FROM question_attempts qa
    WHERE qa.user_id=? AND qa.is_correct=0 AND NOT EXISTS (
      SELECT 1 FROM question_attempts later WHERE later.user_id=qa.user_id AND later.question_id=qa.question_id AND later.is_correct=1 AND later.id > qa.id)`, [uid]);
  const [streakDays] = await pool.query<RowDataPacket[]>(
    "SELECT DATE_FORMAT(day, '%Y-%m-%d') AS d FROM student_analytics WHERE user_id=? AND day >= CURDATE() - INTERVAL 400 DAY", [uid]);
  const activeDays = streakDays.map((d) => String(d.d));

  const questions = Number(totals.questions);
  res.json({
    totals: {
      minutes: Math.round(Number(totals.seconds) / 60),
      questions,
      accuracy: questions ? Math.round((100 * Number(totals.correct)) / questions) : null,
      lessonsDone: Number(totals.lessonsDone), lessonsTotal: Number(totals.lessonsTotal),
      testsTaken: Number(totals.testsTaken), mocksTaken: Number(totals.mocksTaken),
      codingSolved: Number(totals.codingSolved), codingTotal: Number(totals.codingTotal),
      cardsKnown: Number(totals.cardsKnown), cardsRevise: Number(totals.cardsRevise),
      streak: computeStreak(activeDays), activeDays: activeDays.length,
    },
    daily, subjects, weak, strong, tests,
    recommendations: buildRecommendations({
      weak, continueLesson: cont ? { lessonId: Number(cont.lessonId), title: String(cont.title) } : null, subjects,
      testsTaken: Number(totals.testsTaken), mocksTaken: Number(totals.mocksTaken),
      dueFlashcards: Number(totals.cardsRevise), mistakes: Number(mist?.n ?? 0),
    }),
  });
}));

export default r;
