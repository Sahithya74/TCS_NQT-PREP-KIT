import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

/**
 * Coding lab API.
 *
 * SECURITY: this server never executes student code. Python runs in the
 * student's browser (Pyodide in a Web Worker). Java/C/C++ can optionally be
 * forwarded to an isolated Judge0 instance (JUDGE0_URL) with CPU, wall-clock
 * and memory limits. Without JUDGE0_URL, /coding/run returns 501.
 */
const r = Router();

const JUDGE0_LANG: Record<string, number> = { c: 50, cpp: 54, java: 62, python: 71 };
const judge0 = () => process.env.JUDGE0_URL?.replace(/\/$/, '') || null;

r.get('/coding/config', (_req, res) => {
  res.json({ serverExecution: !!judge0(), browserLanguages: ['python'] });
});

r.get('/coding/problems', ah(async (req, res) => {
  const uid = req.user?.id ?? 0;
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT p.id, p.slug, p.title, p.difficulty, p.tags,
      EXISTS(SELECT 1 FROM coding_submissions s WHERE s.problem_id=p.id AND s.user_id=? AND s.passed=1) AS solved,
      EXISTS(SELECT 1 FROM coding_submissions s WHERE s.problem_id=p.id AND s.user_id=?) AS attempted
    FROM coding_problems p ORDER BY FIELD(p.difficulty,'easy','medium','hard'), p.id`, [uid, uid]);
  res.json({ problems: rows.map((p) => ({ ...p, tags: p.tags ? String(p.tags).split(',') : [], solved: !!p.solved, attempted: !!p.attempted })) });
}));

r.get('/coding/problems/:slug', ah(async (req, res) => {
  const [[p]] = await pool.query<RowDataPacket[]>(
    'SELECT id, slug, title, difficulty, tags, description, samples, hints, starter_code AS starter FROM coding_problems WHERE slug=?', [req.params.slug]);
  if (!p) throw new HttpError(404, 'Problem not found');
  res.json({ problem: { ...p, tags: p.tags ? String(p.tags).split(',') : [] } });
}));

/** The reference approach is revealed only when the student asks for it. */
r.get('/coding/problems/:slug/solution', ah(async (req, res) => {
  const [[p]] = await pool.query<RowDataPacket[]>('SELECT solution_explanation AS solution FROM coding_problems WHERE slug=?', [req.params.slug]);
  if (!p) throw new HttpError(404, 'Problem not found');
  res.json({ solution: p.solution });
}));

r.post('/coding/submissions', requireAuth, ah(async (req, res) => {
  const b = parse(z.object({
    slug: z.string(), language: z.enum(['python', 'java', 'c', 'cpp']), code: z.string().min(1).max(20000),
    passed: z.boolean(), executed: z.boolean(),
  }), req.body);
  const [[p]] = await pool.query<RowDataPacket[]>('SELECT id FROM coding_problems WHERE slug=?', [b.slug]);
  if (!p) throw new HttpError(404, 'Problem not found');
  // simulated=1 marks results that were not verified by a server-side sandbox (browser-run or self-review).
  await pool.query('INSERT INTO coding_submissions (user_id, problem_id, language, code, simulated, passed) VALUES (?,?,?,?,?,?)',
    [req.user!.id, p.id, b.language, b.code, 1, b.executed && b.passed ? 1 : 0]);
  res.status(201).json({ ok: true });
}));

/** Optional server-side execution through an isolated Judge0 sandbox. */
r.post('/coding/run', rateLimit({ windowMs: 60_000, limit: 20 }), ah(async (req, res) => {
  const base = judge0();
  if (!base) throw new HttpError(501, 'Server-side code execution is not configured. Python runs in your browser; for other languages compare with the reference solution.');
  const b = parse(z.object({ language: z.enum(['python', 'java', 'c', 'cpp']), code: z.string().min(1).max(20000), stdin: z.string().max(10000).default('') }), req.body);
  const resp = await fetch(`${base}/submissions?base64_encoded=false&wait=true`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(process.env.JUDGE0_KEY ? { 'X-Auth-Token': process.env.JUDGE0_KEY } : {}) },
    body: JSON.stringify({ source_code: b.code, language_id: JUDGE0_LANG[b.language], stdin: b.stdin, cpu_time_limit: 2, wall_time_limit: 5, memory_limit: 128000 }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!resp || !resp.ok) throw new HttpError(502, 'The code runner is unavailable right now.');
  const out = (await resp.json()) as { stdout?: string; stderr?: string; compile_output?: string; status?: { description?: string }; time?: string };
  res.json({ stdout: out.stdout ?? '', stderr: out.stderr || out.compile_output || '', status: out.status?.description ?? 'Unknown', time: out.time ?? null });
}));

export default r;
