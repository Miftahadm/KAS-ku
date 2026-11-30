import { getDeviceMeta, setDeviceMeta } from './offlineDb';

interface DevicePinRecord {
  saltHex: string;
  hashHex: string;
  updatedAt: string;
}

const PIN_META_KEY = 'device_admin_pin';

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function derivePinHash(pin: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(bits);
}

export async function getDevicePinStatus(): Promise<{ configured: boolean; updatedAt?: string }> {
  const record = (await getDeviceMeta(PIN_META_KEY)) as DevicePinRecord | null;
  if (record && record.saltHex && record.hashHex) {
    return { configured: true, updatedAt: record.updatedAt };
  }
  return { configured: false };
}

export async function setDevicePin(pin: string): Promise<void> {
  const clean = pin.trim();
  if (clean.length < 4 || clean.length > 32) {
    throw new Error('PIN perangkat harus terdiri dari 4 hingga 32 karakter.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePinHash(clean, salt);
  const record: DevicePinRecord = {
    saltHex: toHex(salt),
    hashHex,
    updatedAt: new Date().toISOString(),
  };
  await setDeviceMeta(PIN_META_KEY, record);
}

export async function verifyDevicePin(pin: string): Promise<boolean> {
  const record = (await getDeviceMeta(PIN_META_KEY)) as DevicePinRecord | null;
  if (!record || !record.saltHex || !record.hashHex) return false;
  const candidateHash = await derivePinHash(pin.trim(), fromHex(record.saltHex));
  if (candidateHash.length !== record.hashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < candidateHash.length; i++) {
    diff |= candidateHash.charCodeAt(i) ^ record.hashHex.charCodeAt(i);
  }
  return diff === 0;
}

export async function clearDevicePin(): Promise<void> {
  await setDeviceMeta(PIN_META_KEY, null);
}
