import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import { config, getTodayDateString } from './config.js';
import { connectDatabase, getDbMode } from './db/index.js';
import { seedIfEmpty } from './db/seed.js';
import { initSocket } from './socket/index.js';

import authRoutes from './routes/auth.js';
import hospitalRoutes from './routes/hospitals.js';
import doctorRoutes from './routes/doctors.js';
import queueRoutes from './routes/queues.js';
import appointmentRoutes from './routes/appointments.js';
import recordRoutes from './routes/records.js';
import emergencyRoutes from './routes/emergencies.js';
import adminRoutes from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function start() {
  await connectDatabase();
  await seedIfEmpty();

  const app = express();
  const server = http.createServer(app);
  initSocket(server, config.clientOrigin);

  app.use(
    cors({
      origin: config.clientOrigin === '*' ? true : config.clientOrigin.split(','),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Hospital Connect API',
      dbMode: getDbMode(),
      date: getTodayDateString(),
      demoMode: config.demoMode,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/hospitals', hospitalRoutes);
  app.use('/api/doctors', doctorRoutes);
  app.use('/api/queues', queueRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/records', recordRoutes);
  app.use('/api/emergencies', emergencyRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve production client build if present
  const distDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Fallback 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });

  server.listen(config.port, '0.0.0.0', () => {
    console.log(`[Server] Hospital Connect running on http://localhost:${config.port} (DB: ${getDbMode()})`);
  });
}

start().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
