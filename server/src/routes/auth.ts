import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../db/pool.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const r = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(190),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

const publicUser = (u: RowDataPacket) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, dailyGoalMinutes: u.daily_goal_minutes,
  preferences: u.preferences ?? {}, createdAt: u.created_at,
});

async function findUser(where: 'id' | 'email', value: unknown) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.${where} = ?`, [value]);
  return rows[0];
}

r.post('/signup', ah(async (req, res) => {
  const body = parse(signupSchema, req.body);
  if (await findUser('email', body.email)) throw new HttpError(409, 'An account with this email already exists.');
  const hash = await bcrypt.hash(body.password, 10);
  const [ins] = await pool.query<ResultSetHeader>(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [body.name, body.email, hash]);
  const u = await findUser('id', ins.insertId);
  res.status(201).json({ token: signToken({ id: u.id, role: u.role, name: u.name }), user: publicUser(u) });
}));

r.post('/login', ah(async (req, res) => {
  const body = parse(loginSchema, req.body);
  const u = await findUser('email', body.email);
  if (!u || !(await bcrypt.compare(body.password, u.password_hash))) throw new HttpError(401, 'Incorrect email or password.');
  res.json({ token: signToken({ id: u.id, role: u.role, name: u.name }), user: publicUser(u) });
}));

r.get('/me', requireAuth, ah(async (req, res) => {
  const u = await findUser('id', req.user!.id);
  if (!u) throw new HttpError(404, 'User not found');
  res.json({ user: publicUser(u) });
}));

r.patch('/me', requireAuth, ah(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2).max(100).optional(),
    dailyGoalMinutes: z.number().int().min(5).max(480).optional(),
    preferences: z.record(z.string(), z.unknown()).optional(),
  }), req.body);
  await pool.query('UPDATE users SET name = COALESCE(?, name), daily_goal_minutes = COALESCE(?, daily_goal_minutes), preferences = COALESCE(?, preferences) WHERE id = ?',
    [body.name ?? null, body.dailyGoalMinutes ?? null, body.preferences ? JSON.stringify(body.preferences) : null, req.user!.id]);
  res.json({ user: publicUser(await findUser('id', req.user!.id)) });
}));

/**
 * Forgot password: no email service is configured in the MVP, so this always
 * returns the same message (no account enumeration). Wire up an SMTP provider
 * to actually send reset links — see docs/DEVELOPMENT.md.
 */
r.post('/forgot-password', ah(async (req, res) => {
  parse(z.object({ email: z.string().email() }), req.body);
  res.json({ message: 'If that email is registered, a reset link will be sent.' });
}));

export default r;
