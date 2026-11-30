import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { MonitoringEvent } from '../src/types/finance.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LOGS_FILE = path.join(DATA_DIR, 'monitoring-logs.json');

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\])/i;

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (PRIVATE_HOST_REGEX.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function readMonitoringLogs(): MonitoringEvent[] {
  try {
    if (!fs.existsSync(LOGS_FILE)) return [];
    const raw = fs.readFileSync(LOGS_FILE, 'utf-8');
    return JSON.parse(raw) as MonitoringEvent[];
  } catch {
    return [];
  }
}

function appendMonitoringLog(event: MonitoringEvent): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const existing = readMonitoringLogs();
  const next = [event, ...existing].slice(0, 50);
  fs.writeFileSync(LOGS_FILE, JSON.stringify(next, null, 2));
}

export async function dispatchMonitoringAlert(input: {
  level: 'info' | 'warning' | 'error';
  source: 'sentry' | 'telegram' | 'webhook' | 'sync';
  title: string;
  message: string;
}): Promise<MonitoringEvent> {
  const deliveredTo: string[] = ['local-audit-log'];

  // 1. Telegram Bot API Dispatch
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (tgToken && tgChatId) {
    try {
      const text = `[KAS-ku ${input.level.toUpperCase()}] ${input.title}\n\n${input.message}`;
      const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text }),
      });
      if (res.ok) {
        deliveredTo.push('telegram-bot-api');
      }
    } catch {
      // Fail safely without crashing app flow
    }
  }

  // 2. Zapier / Custom Webhook Dispatch (with SSRF guard)
  const webhookUrl = process.env.ZAPIER_WEBHOOK_URL?.trim();
  if (webhookUrl && isSafeExternalHttpsUrl(webhookUrl)) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'KAS-ku',
          level: input.level,
          title: input.title,
          message: input.message,
          timestamp: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        deliveredTo.push('zapier-webhook');
      }
    } catch {
      // Fail safely
    }
  }

  // 3. Sentry Store Endpoint (when SENTRY_DSN is configured)
  const sentryDsn = process.env.SENTRY_DSN?.trim();
  if (sentryDsn && input.level === 'error') {
    try {
      const dsnUrl = new URL(sentryDsn);
      const publicKey = dsnUrl.username;
      const projectId = dsnUrl.pathname.replace(/^\//, '');
      const storeUrl = `${dsnUrl.protocol}//${dsnUrl.host}/api/${projectId}/store/`;
      if (publicKey && projectId && isSafeExternalHttpsUrl(storeUrl)) {
        const res = await fetch(storeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=kasku-server/1.0`,
          },
          body: JSON.stringify({
            event_id: crypto.randomUUID().replace(/-/g, ''),
            level: 'error',
            platform: 'node',
            message: `${input.title}: ${input.message}`,
            timestamp: Date.now() / 1000,
          }),
        });
        if (res.ok) {
          deliveredTo.push('sentry-ingest');
        }
      }
    } catch {
      // Fail safely
    }
  }

  const event: MonitoringEvent = {
    id: `mon-${crypto.randomBytes(6).toString('hex')}`,
    level: input.level,
    source: input.source,
    title: input.title,
    message: input.message,
    deliveredTo,
    createdAt: new Date().toISOString(),
  };

  appendMonitoringLog(event);
  return event;
}
