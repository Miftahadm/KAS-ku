import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ADMIN_CRED_FILE = path.join(DATA_DIR, 'admin.json');

interface StoredAdminCredential {
  hash: string; // format: scrypt$saltHex$derivedHex
  claimedAt: string;
}

// In-memory session secret fallback if SESSION_SECRET env var is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const ACTIVE_SESSIONS = new Map<string, { issuedAt: number; expiresAt: number }>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SESSION_SECRET;
}

export function hashPasscodeScrypt(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasscodeScrypt(passcode: string, storedHash: string): boolean {
  try {
    let salt = '';
    let expectedHex = '';

    if (storedHash.startsWith('scrypt$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 3) return false;
      salt = parts[1];
      expectedHex = parts[2];
    } else if (storedHash.includes(':')) {
      const parts = storedHash.split(':');
      if (parts.length !== 2) return false;
      salt = parts[0];
      expectedHex = parts[1];
    } else {
      return false;
    }

    const derivedBuf = crypto.scryptSync(passcode, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function readClaimedAdminFile(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(ADMIN_CRED_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_CRED_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredAdminCredential;
    if (typeof parsed?.hash === 'string' && parsed.hash.length > 10) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function classifyEnvSecret(envHash: string | undefined): 'none' | 'placeholder' | 'scrypt' | 'colon' | 'sha256' | 'raw' {
  const val = envHash?.trim() ?? '';
  if (!val) return 'none';
  if (val.startsWith('MY_') || val === 'YOUR_ADMIN_SECRET_HASH') return 'placeholder';
  if (val.startsWith('scrypt$')) return 'scrypt';
  if (val.includes(':')) return 'colon';
  if (/^[a-f0-9]{64}$/i.test(val)) return 'sha256';
  return 'raw';
}

export function getAdminConfigStatus(): {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
} {
  const envHash = process.env.ADMIN_SECRET_HASH?.trim();
  const envFormat = classifyEnvSecret(envHash);
  if (envFormat !== 'none' && envFormat !== 'placeholder') {
    return { configured: true, source: 'env' };
  }
  const claimed = readClaimedAdminFile();
  if (claimed) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unclaimed' };
}

export function claimFirstAdminPasscode(passcode: string): { ok: boolean; error?: string } {
  const status = getAdminConfigStatus();
  if (status.configured) {
    return { ok: false, error: 'PIN Admin sudah diklaim atau dikonfigurasi di server.' };
  }
  if (typeof passcode !== 'string' || passcode.trim().length < 4 || passcode.trim().length > 64) {
    return { ok: false, error: 'PIN Admin harus terdiri dari 4 hingga 64 karakter.' };
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const record: StoredAdminCredential = {
    hash: hashPasscodeScrypt(passcode.trim()),
    claimedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_CRED_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  if (typeof passcode !== 'string' || passcode.trim().length === 0) return false;
  const candidate = passcode.trim();
  const envHash = process.env.ADMIN_SECRET_HASH?.trim();
  const envFormat = classifyEnvSecret(envHash);

  if (envHash && envFormat !== 'none' && envFormat !== 'placeholder') {
    if (envFormat === 'scrypt' || envFormat === 'colon') {
      return verifyPasscodeScrypt(candidate, envHash);
    }
    if (envFormat === 'sha256') {
      const candidateSha = crypto.createHash('sha256').update(candidate).digest();
      const expectedSha = Buffer.from(envHash, 'hex');
      return candidateSha.length === expectedSha.length && crypto.timingSafeEqual(candidateSha, expectedSha);
    }
    // Constant-time comparison via SHA-256 digests if raw secret was placed in env
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envHash).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = readClaimedAdminFile();
  if (!claimed) return false;
  return verifyPasscodeScrypt(candidate, claimed.hash);
}

export function issueAdminSessionToken(): { token: string; expiresAt: string } {
  const now = Date.now();
  const expiresAtMs = now + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(24).toString('hex');
  const payload = `${nonce}.${expiresAtMs}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
  const token = `${payload}.${sig}`;
  ACTIVE_SESSIONS.set(token, { issuedAt: now, expiresAt: expiresAtMs });
  return {
    token,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

export function revokeAdminSessionToken(token: string): void {
  ACTIVE_SESSIONS.delete(token);
}

export function verifySessionToken(token: string): boolean {
  const session = ACTIVE_SESSIONS.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    ACTIVE_SESSIONS.delete(token);
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
  const a = Buffer.from(parts[2], 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Otorisasi Admin diperlukan.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifySessionToken(token)) {
    res.status(401).json({ ok: false, error: 'Sesi Admin tidak valid atau telah kedaluwarsa.' });
    return;
  }
  next();
}
