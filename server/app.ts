import express from 'express';
import cors from 'cors';
import { apiRouter } from './apiRouter';

export const createExpressApp = () => {
  const app = express();

  // Enable CORS for external agents and bots
  app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-secret-token', 'x-api-key']
  }));

  // JSON & URL-encoded body parser with generous limit for photos / base64
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Mount API router at /api
  app.use('/api', apiRouter);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Clean Master Integration Server',
      timestamp: new Date().toISOString()
    });
  });

  return app;
};
