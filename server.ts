import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { dispatchMonitoringAlert, readMonitoringLogs } from './server/monitoring.ts';

const ALLOWLISTED_DEVOPS_FILES: Record<string, string> = {
  '.cursorrules': path.resolve(process.cwd(), '.cursorrules'),
  'schema.prisma': path.resolve(process.cwd(), 'prisma/schema.prisma'),
  'schema.sql': path.resolve(process.cwd(), 'supabase/schema.sql'),
  'ci-cd.yml': path.resolve(process.cwd(), '.github/workflows/ci-cd.yml'),
  'vercel.json': path.resolve(process.cwd(), 'vercel.json'),
  'eas.json': path.resolve(process.cwd(), 'eas.json'),
  'GITHUB_SYNC_API.md': path.resolve(process.cwd(), 'docs/GITHUB_SYNC_API.md'),
  '.env.example': path.resolve(process.cwd(), '.env.example'),
};

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'KAS-ku Offline-First PWA & Google Drive Companion',
      timestamp: new Date().toISOString(),
    });
  });

  // Layer 6: Monitoring & Telegram/Sentry Alerts
  app.get('/api/monitoring/logs', (_req, res) => {
    res.json({ ok: true, logs: readMonitoringLogs() });
  });

  app.post('/api/monitoring/alert', async (req, res) => {
    const level =
      req.body?.level === 'error' || req.body?.level === 'warning' ? req.body.level : 'info';
    const source =
      req.body?.source === 'sentry' ||
      req.body?.source === 'telegram' ||
      req.body?.source === 'webhook'
        ? req.body.source
        : 'telegram';
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : 'Laporan Ringkasan KAS-ku';
    const message =
      typeof req.body?.message === 'string' && req.body.message.trim()
        ? req.body.message.trim().slice(0, 1200)
        : 'Status operasional normal.';

    const event = await dispatchMonitoringAlert({ level, source, title, message });
    res.json({ ok: true, event });
  });

  // Allowlisted DevOps Architecture Files Viewer
  app.get('/api/devops/files', (_req, res) => {
    const files = Object.entries(ALLOWLISTED_DEVOPS_FILES).map(([name, filePath]) => {
      let content = '';
      try {
        content = fs.readFileSync(filePath, 'utf-8');
      } catch {
        content = '// File belum tersedia';
      }
      return { name, content };
    });
    res.json({ ok: true, files });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KAS-ku server running on http://localhost:${PORT}`);
  });
}

startServer();
