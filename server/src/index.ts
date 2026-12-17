import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { errorHandler } from './lib/http.js';
import { optionalAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import contentRoutes from './routes/content.js';
import meRoutes from './routes/me.js';
import practiceRoutes from './routes/practice.js';
import testRoutes from './routes/tests.js';
import revisionRoutes from './routes/revision.js';
import codingRoutes from './routes/coding.js';
import analyticsRoutes from './routes/analytics.js';
import adminRoutes from './routes/admin.js';

// Fail fast on a misconfigured deployment instead of erroring on the first login.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('JWT_SECRET must be set in server/.env (at least 16 characters).');
  process.exit(1);
}

// Optional: serve the built client from this server (single-origin deploy).
const clientDist = process.env.CLIENT_DIST ? path.resolve(process.env.CLIENT_DIST) : null;
if (clientDist && !fs.existsSync(path.join(clientDist, 'index.html'))) {
  console.error(`CLIENT_DIST is set but ${clientDist}/index.html was not found. Run "npm run build" in client/ first.`);
  process.exit(1);
}

const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 0));
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      // Pyodide (the in-browser Python runner) loads from jsDelivr and needs WebAssembly.
      'script-src': ["'self'", "'wasm-unsafe-eval'", 'https://cdn.jsdelivr.net'],
      'connect-src': ["'self'", 'https://cdn.jsdelivr.net'],
      'worker-src': ["'self'", 'blob:'],
      'img-src': ["'self'", 'data:'],
    },
  },
}));
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '200kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300 }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 30 }));
app.use(optionalAuth);

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api', meRoutes);
app.use('/api', practiceRoutes);
app.use('/api', testRoutes);
app.use('/api', revisionRoutes);
app.use('/api', codingRoutes);
app.use('/api', analyticsRoutes);
app.use('/api', adminRoutes);
app.use('/api', contentRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

if (clientDist) {
  // Hashed build assets can be cached forever; index.html must always be revalidated.
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`NQT PrepVerse API on http://localhost:${port}`));
