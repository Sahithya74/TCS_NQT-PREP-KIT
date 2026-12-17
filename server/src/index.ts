import 'dotenv/config';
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

const app = express();
app.use(helmet());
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
app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`NQT PrepVerse API on http://localhost:${port}`));
