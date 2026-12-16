import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError } from '../lib/http.js';

export interface AuthUser {
  id: number;
  role: 'student' | 'admin';
  name: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET must be set (min 16 chars)');
  return s;
};

export const signToken = (u: AuthUser) => jwt.sign(u, secret(), { expiresIn: '7d' });

/** Attaches req.user when a valid token is present; never rejects (guest access). */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = jwt.verify(h.slice(7), secret()) as AuthUser;
      req.user = { id: p.id, role: p.role, name: p.name };
    } catch {
      /* invalid token -> treat as guest */
    }
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Admin access required.'));
  next();
}
