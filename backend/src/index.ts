import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import requestRoutes from './routes/request.routes';
import questionRoutes from './routes/question.routes';
import adminRoutes from './routes/admin.routes';
import briefRoutes from './routes/brief.routes';
import messageRoutes from './routes/message.routes';
import reportRoutes from './routes/report.routes';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: '250kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'zeroguess-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/briefs', briefRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/reports', reportRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`ZeroGuess API listening on http://localhost:${env.PORT}`);
});

export default app;
