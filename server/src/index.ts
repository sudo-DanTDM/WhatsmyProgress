import fs from 'fs';
import path from 'path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import './config/firebase';
import { errorHandler } from './middleware/errorHandler';
import applyRoutes from './routes/apply.routes';
import authRoutes from './routes/auth.routes';
import externalRoutes from './routes/external.routes';
import gameRoutes from './routes/game.routes';
import parentRoutes from './routes/parent.routes';
import publicRoutes from './routes/public.routes';
import schoolRoutes from './routes/school.routes';
import teacherRoutes from './routes/teacher.routes';
import ultraRoutes from './routes/ultra.routes';

export const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// API v1 routes
app.use('/api/v1/public/apply', applyRoutes);
app.use('/api/v1/public/game', gameRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/ultra', ultraRoutes);
app.use('/api/v1/school', schoolRoutes);
app.use('/api/v1/teacher', teacherRoutes);
app.use('/api/v1/parent', parentRoutes);
app.use('/api/v1/external', externalRoutes);

// Catch-all 404 for unmatched API routes
app.use('/api', (_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'API route not found',
    },
  });
});

// SPA static asset serving & client-side routing fallback
const clientDistPath = path.resolve(__dirname, '..', '..', 'client', 'dist');
const clientIndexHtml = path.join(clientDistPath, 'index.html');

if (fs.existsSync(clientDistPath) && fs.existsSync(clientIndexHtml)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(clientIndexHtml);
  });
}

// Centralized error formatter (must be mounted last)
app.use(errorHandler);

const port = Number(process.env.PORT) || 3000;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Unified School Portal server listening on port ${port}`);
  });
}
