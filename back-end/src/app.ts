import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import authRouter from './routes/auth.r.js';
import assessmentRouter from './routes/assessment.r.js';
import institutionRouter from './routes/institution.r.js';
import resumeRouter from './routes/resume.r.js';
import roadmapRouter from './routes/roadmap.r.js';
import skillsRouter from './routes/skills.r.js';
import { configurePassport } from './config/passport.js';
import { MulterError } from 'multer';

configurePassport();

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRouter);
app.use('/resume', resumeRouter);
app.use('/skills', skillsRouter);
app.use('/roadmap', roadmapRouter);
app.use('/assessment', assessmentRouter);
app.use('/college', institutionRouter);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({
      error: status === 413 ? 'Resume exceeds the 5 MB upload limit' : 'Invalid resume upload',
    });
  }
  console.error('Unhandled request error:', error);
  return res.status(500).json({ error: 'Internal server error' });
});

export default app;