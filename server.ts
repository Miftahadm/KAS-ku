import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { dispatchMonitoringAlert, readMonitoringLogs } from './server/monitoring.ts';
import {
  claimFirstAdminPasscode,
  getAdminConfigStatus,
  issueAdminSessionToken,
  requireAdminAuth,
  revokeAdminSessionToken,
  verifyAdminPasscode,
} from './server/security.ts';
import {
  readServerDataset,
  reconcileClientSync,
  updateAppSettings,
} from './server/store.ts';
import type { AppSettings } from './src/types/finance.ts';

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

async function pushSnapshotToGitHub(payloadJson: string): Promise<{
  mode: 'github-api' | 'local-cloud-ledger';
  commitSha: string;
  filePath: string;
  note: string;
}> {
  const token = process.env.GITHUB_ACCESS_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || 'main';
  const filePath = 'snapshots/kasku-backup.json';

  if (!token || !repo || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
    const deterministicSha = crypto
      .createHash('sha1')
      .update(payloadJson)
      .digest('hex')
      .slice(0, 12);
    return {
      mode: 'local-cloud-ledger',
      commitSha: deterministicSha,
      filePath,
      note: 'Tersinkronisasi ke Cloud Ledger lokal. Tambahkan GITHUB_ACCESS_TOKEN & GITHUB_REPO di Secrets untuk push langsung ke GitHub.',
    };
  }

  try {
    const apiBase = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'KAS-ku-Sync-Engine',
    };

    let existingSha: string | undefined;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const existingData = (await getRes.json()) as { sha?: string };
      existingSha = existingData.sha;
    }

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `chore(sync): snapshot arus kas KAS-ku ${new Date().toISOString()}`,
        content: Buffer.from(payloadJson, 'utf-8').toString('base64'),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (!putRes.ok) {
      throw new Error(`GitHub API HTTP ${putRes.status}`);
    }

    const result = (await putRes.json()) as { commit?: { sha?: string } };
    return {
      mode: 'github-api',
      commitSha: result.commit?.sha?.slice(0, 12) ?? 'synced',
      filePath,
      note: `Snapshot berhasil di-commit ke repositori GitHub ${repo} (${branch}).`,
    };
  } catch (err) {
    const fallbackSha = crypto
      .createHash('sha1')
      .update(payloadJson)
      .digest('hex')
      .slice(0, 12);
    return {
      mode: 'local-cloud-ledger',
      commitSha: fallbackSha,
      filePath,
      note: `GitHub API tidak terjangkau (${err instanceof Error ? err.message : 'network'}); tersimpan aman di Cloud Ledger.`,
    };
  }
}

async function syncSettingsToGitHub(appSettings: AppSettings): Promise<void> {
  const token = process.env.GITHUB_ACCESS_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || 'main';
  if (!token || !repo || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) return;

  try {
    const filePath = 'snapshots/kasku-settings.json';
    const apiBase = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'KAS-ku-Sync-Engine',
    };
    let existingSha: string | undefined;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const existingData = (await getRes.json()) as { sha?: string };
      existingSha = existingData.sha;
    }
    await fetch(apiBase, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `chore(cms): update AppSettings KAS-ku ${appSettings.updatedAt}`,
        content: Buffer.from(JSON.stringify(appSettings, null, 2), 'utf-8').toString('base64'),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
  } catch {
    // Non-blocking cloud backup
  }
}

async function syncSettingsToSupabase(appSettings: AppSettings): Promise<void> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseKey || !supabaseUrl.startsWith('https://')) return;

  try {
    await fetch(`${supabaseUrl}/rest/v1/app_settings?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: 'global',
        brand_name: appSettings.brandName,
        entity_name: appSettings.entityName,
        welcome_headline: appSettings.welcomeHeadline,
        tagline: appSettings.tagline,
        accent_color: appSettings.accentColor,
        default_theme: appSettings.defaultTheme,
        table_density: appSettings.tableDensity,
        currency_symbol: appSettings.currencySymbol,
        apk_version: appSettings.apkVersion,
        apk_download_url: appSettings.apkDownloadUrl,
        enable_receipt_ocr: appSettings.enableReceiptOcr,
        enable_budget_alerts: appSettings.enableBudgetAlerts,
        auto_sync_on_online: appSettings.autoSyncOnOnline,
        updated_at: appSettings.updatedAt,
      }),
    });
  } catch {
    // Non-blocking cloud backup
  }
}

async function hydrateSettingsFromGitHubOnBoot(): Promise<void> {
  const token = process.env.GITHUB_ACCESS_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || 'main';
  if (!token || !repo || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) return;

  try {
    const apiBase = `https://api.github.com/repos/${repo}/contents/snapshots/kasku-settings.json?ref=${encodeURIComponent(branch)}`;
    const res = await fetch(apiBase, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'KAS-ku-Sync-Engine',
      },
    });
    if (!res.ok) return;
    const payload = (await res.json()) as { content?: string };
    if (!payload.content) return;
    const remoteSettings = JSON.parse(
      Buffer.from(payload.content, 'base64').toString('utf-8')
    ) as AppSettings;
    const local = readServerDataset().appSettings;
    if ((Date.parse(remoteSettings.updatedAt) || 0) > (Date.parse(local.updatedAt) || 0)) {
      updateAppSettings(remoteSettings);
    }
  } catch {
    // Keep local server store if unreachable
  }
}

async function startServer() {
  await hydrateSettingsFromGitHubOnBoot();
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const settingsClients = new Set<express.Response>();

  const broadcastAppSettings = (appSettings: AppSettings) => {
    const payload = `event: appSettings:updated\ndata: ${JSON.stringify(appSettings)}\n\n`;
    for (const client of settingsClients) {
      try {
        client.write(payload);
      } catch {
        settingsClients.delete(client);
      }
    }
  };

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'KAS-ku Sync & Admin API',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/bootstrap', (_req, res) => {
    const dataset = readServerDataset();
    res.json({
      ok: true,
      data: dataset,
      integrations: {
        githubConfigured: Boolean(process.env.GITHUB_ACCESS_TOKEN && process.env.GITHUB_REPO),
        sentryConfigured: Boolean(process.env.SENTRY_DSN),
        telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
        supabaseConfigured: Boolean(process.env.SUPABASE_URL),
      },
    });
  });

  // Global AppSettings read & real-time SSE broadcast across all devices
  app.get('/api/settings', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const dataset = readServerDataset();
    res.json({ ok: true, appSettings: dataset.appSettings });
  });

  app.get('/api/settings/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const current = readServerDataset().appSettings;
    res.write(`event: appSettings:updated\ndata: ${JSON.stringify(current)}\n\n`);
    settingsClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        settingsClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      settingsClients.delete(res);
    });
  });

  // Admin CMS Authentication & First-Run Claim
  app.get('/api/admin/status', (_req, res) => {
    res.json({ ok: true, ...getAdminConfigStatus() });
  });

  app.post('/api/admin/claim', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const claimed = claimFirstAdminPasscode(passcode);
    if (!claimed.ok) {
      res.status(400).json(claimed);
      return;
    }
    const session = issueAdminSessionToken();
    res.json({ ok: true, ...session });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ ok: false, error: 'PIN Admin tidak valid.' });
      return;
    }
    const session = issueAdminSessionToken();
    res.json({ ok: true, ...session });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      revokeAdminSessionToken(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // Protected Dynamic UI/UX Control Endpoint
  app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
    const body = (req.body ?? {}) as Partial<AppSettings>;
    const sanitized: Partial<AppSettings> = {};

    if (typeof body.brandName === 'string' && body.brandName.trim()) {
      sanitized.brandName = body.brandName.trim().slice(0, 40);
    }
    if (typeof body.entityName === 'string' && body.entityName.trim()) {
      sanitized.entityName = body.entityName.trim().slice(0, 80);
    }
    if (typeof body.welcomeHeadline === 'string' && body.welcomeHeadline.trim()) {
      sanitized.welcomeHeadline = body.welcomeHeadline.trim().slice(0, 100);
    }
    if (typeof body.tagline === 'string') {
      sanitized.tagline = body.tagline.trim().slice(0, 160);
    }
    if (body.accentColor && ['emerald', 'indigo', 'teal', 'amber'].includes(body.accentColor)) {
      sanitized.accentColor = body.accentColor;
    }
    if (body.defaultTheme && ['light', 'dark'].includes(body.defaultTheme)) {
      sanitized.defaultTheme = body.defaultTheme;
    }
    if (body.tableDensity && ['comfortable', 'compact'].includes(body.tableDensity)) {
      sanitized.tableDensity = body.tableDensity;
    }
    if (typeof body.currencySymbol === 'string' && body.currencySymbol.trim()) {
      sanitized.currencySymbol = body.currencySymbol.trim().slice(0, 6);
    }
    if (typeof body.apkVersion === 'string' && body.apkVersion.trim()) {
      sanitized.apkVersion = body.apkVersion.trim().slice(0, 20);
    }
    if (typeof body.apkDownloadUrl === 'string') {
      const urlVal = body.apkDownloadUrl.trim();
      if (urlVal === '' || urlVal.startsWith('https://')) {
        sanitized.apkDownloadUrl = urlVal.slice(0, 300);
      }
    }
    if (typeof body.enableReceiptOcr === 'boolean') {
      sanitized.enableReceiptOcr = body.enableReceiptOcr;
    }
    if (typeof body.enableBudgetAlerts === 'boolean') {
      sanitized.enableBudgetAlerts = body.enableBudgetAlerts;
    }
    if (typeof body.autoSyncOnOnline === 'boolean') {
      sanitized.autoSyncOnOnline = body.autoSyncOnOnline;
    }

    const updated = updateAppSettings(sanitized);
    broadcastAppSettings(updated);
    void syncSettingsToGitHub(updated);
    void syncSettingsToSupabase(updated);
    res.json({ ok: true, appSettings: updated });
  });

  // Dual-Mode GitHub Cloud Sync
  app.post('/api/sync/github', async (req, res) => {
    try {
      const snapshot = (req.body?.snapshot ?? {}) as Record<string, unknown>;
      const mutationsCount = Array.isArray(req.body?.mutations) ? req.body.mutations.length : 0;

      const { dataset, resolvedConflicts } = reconcileClientSync({
        wallets: Array.isArray(snapshot.wallets) ? snapshot.wallets : [],
        categories: Array.isArray(snapshot.categories) ? snapshot.categories : [],
        transactions: Array.isArray(snapshot.transactions) ? snapshot.transactions : [],
        budgets: Array.isArray(snapshot.budgets) ? snapshot.budgets : [],
      });

      const payloadJson = JSON.stringify(
        {
          app: 'KAS-ku',
          syncedAt: dataset.lastSyncedAt,
          walletsCount: dataset.wallets.length,
          transactionsCount: dataset.transactions.length,
          data: {
            wallets: dataset.wallets,
            categories: dataset.categories,
            transactions: dataset.transactions.map((t) => ({
              ...t,
              receiptDataUrl: t.receiptDataUrl ? '[embedded-receipt]' : undefined,
            })),
            budgets: dataset.budgets,
          },
        },
        null,
        2
      );

      const githubSync = await pushSnapshotToGitHub(payloadJson);

      await dispatchMonitoringAlert({
        level: 'info',
        source: 'sync',
        title: 'Sinkronisasi Dual-Mode Selesai',
        message: `${mutationsCount} mutasi diproses, ${resolvedConflicts} konflik diselesaikan (${githubSync.mode}).`,
      });

      res.json({
        ok: true,
        mergedAt: dataset.lastSyncedAt,
        acceptedMutations: mutationsCount,
        resolvedConflicts,
        githubSync,
        data: dataset,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      await dispatchMonitoringAlert({
        level: 'error',
        source: 'sentry',
        title: 'Kegagalan Sinkronisasi GitHub',
        message: msg,
      });
      res.status(500).json({ ok: false, error: msg });
    }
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

  // APK Release Manifest & Share Endpoint
  app.get('/api/apk/manifest', (_req, res) => {
    const dataset = readServerDataset();
    const s3Url =
      dataset.appSettings.apkDownloadUrl || process.env.S3_APK_DOWNLOAD_URL?.trim() || '';
    res.json({
      ok: true,
      appName: dataset.appSettings.brandName,
      packageId: 'id.kasku.umkm',
      version: dataset.appSettings.apkVersion,
      buildProfile: 'production-apk (Expo EAS)',
      directApkUrl: s3Url,
      shareUrl: process.env.APP_URL || '',
    });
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

  // Vite dev middleware or static dist serving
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
