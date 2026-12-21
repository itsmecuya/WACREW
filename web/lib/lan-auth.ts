import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { safeDataPath } from './paths';

export const LAN_DEVICE_COOKIE = 'wac_lan_device';
export const LAN_PIN_TTL_MS = 5 * 60 * 1000;
export const LAN_DEVICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const LAN_MAX_ATTEMPTS = 5;
export const LAN_RATE_WINDOW_MS = 60 * 1000;

export type LanDeviceRole = 'operator' | 'viewer';

export interface LanDeviceRecord {
  id: string;
  name: string;
  role: LanDeviceRole;
  tokenHash: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface LanDevicePublic {
  id: string;
  name: string;
  role: LanDeviceRole;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  active: boolean;
}

interface PendingPin {
  pinHash: string;
  role: LanDeviceRole;
  expiresAt: number;
}

interface LanStoreData {
  requirePairing: boolean;
  pendingPin: PendingPin | null;
  devices: LanDeviceRecord[];
}

const DEFAULT_STORE: LanStoreData = {
  requirePairing: false,
  pendingPin: null,
  devices: [],
};

const attemptBuckets = new Map<string, number[]>();

export function lanStorePath(): string {
  return safeDataPath('.lan-devices.json');
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function stripHostPort(raw: string | null | undefined): string {
  if (!raw) return '';
  let value = raw.trim().toLowerCase();
  if (!value) return '';

  if (value.startsWith('[')) {
    const closeIdx = value.indexOf(']');
    if (closeIdx === -1) return '';
    return value.slice(1, closeIdx);
  }
  const firstColon = value.indexOf(':');
  if (firstColon !== -1 && value.indexOf(':', firstColon + 1) === -1) {
    value = value.slice(0, firstColon);
  }
  return value;
}

export function isLoopbackAddress(raw: string | null | undefined): boolean {
  const value = stripHostPort(raw);
  if (!value) return false;
  return (
    value === '127.0.0.1' ||
    value === '::1' ||
    value === '::ffff:127.0.0.1' ||
    value === 'localhost'
  );
}

export function isPrivateLanAddress(raw: string | null | undefined): boolean {
  let value = stripHostPort(raw);
  if (!value) return false;
  if (value.startsWith('::ffff:')) {
    value = value.slice('::ffff:'.length);
  }
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(value)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(value)) return true;
  const m172 = value.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isLoopbackRequest(headers: Headers): boolean {
  const host = headers.get('x-forwarded-host')?.split(',')[0]?.trim() || headers.get('host');
  if (!isLoopbackAddress(host)) return false;
  const forwardedFor = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwardedFor && !isLoopbackAddress(forwardedFor)) return false;
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && !isLoopbackAddress(realIp)) return false;
  return true;
}

export function isPrivateLanRequest(headers: Headers): boolean {
  const host = headers.get('x-forwarded-host')?.split(',')[0]?.trim() || headers.get('host');
  const forwardedFor = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = headers.get('x-real-ip')?.trim();
  return (
    isPrivateLanAddress(host) ||
    isPrivateLanAddress(forwardedFor) ||
    isPrivateLanAddress(realIp)
  );
}

export function checkLanRateLimit(ip: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const key = (ip || 'unknown').slice(0, 64);
  const cutoff = nowMs - LAN_RATE_WINDOW_MS;
  const hits = (attemptBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= LAN_MAX_ATTEMPTS) {
    const oldest = hits[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + LAN_RATE_WINDOW_MS - nowMs) / 1000));
    attemptBuckets.set(key, hits);
    return { allowed: false, retryAfterSec };
  }
  hits.push(nowMs);
  attemptBuckets.set(key, hits);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetLanRateLimits(): void {
  attemptBuckets.clear();
}

export function readLanStore(file = lanStorePath()): LanStoreData {
  try {
    if (!existsSync(file)) return { ...DEFAULT_STORE, devices: [] };
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<LanStoreData>;
    return {
      requirePairing: Boolean(raw.requirePairing),
      pendingPin:
        raw.pendingPin &&
        typeof raw.pendingPin.pinHash === 'string' &&
        typeof raw.pendingPin.expiresAt === 'number'
          ? {
              pinHash: raw.pendingPin.pinHash,
              role: raw.pendingPin.role === 'viewer' ? 'viewer' : 'operator',
              expiresAt: raw.pendingPin.expiresAt,
            }
          : null,
      devices: Array.isArray(raw.devices) ? raw.devices : [],
    };
  } catch {
    return { ...DEFAULT_STORE, devices: [] };
  }
}

async function writeLanStore(data: LanStoreData, file = lanStorePath()): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}`;
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await chmod(tmp, 0o600).catch(() => undefined);
  await rename(tmp, file);
  await chmod(file, 0o600).catch(() => undefined);
}

export function toPublicDevice(d: LanDeviceRecord, nowMs = Date.now()): LanDevicePublic {
  const active = d.revokedAt === null && new Date(d.expiresAt).getTime() > nowMs;
  return {
    id: d.id,
    name: d.name,
    role: d.role,
    createdAt: d.createdAt,
    lastSeenAt: d.lastSeenAt,
    expiresAt: d.expiresAt,
    active,
  };
}

export async function createPairingPin(
  role: LanDeviceRole = 'operator',
  nowMs = Date.now(),
  file = lanStorePath(),
): Promise<{ pin: string; expiresAt: string; role: LanDeviceRole }> {
  const store = readLanStore(file);
  const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const expiresAtMs = nowMs + LAN_PIN_TTL_MS;
  store.pendingPin = {
    pinHash: sha256Hex(pin),
    role,
    expiresAt: expiresAtMs,
  };
  await writeLanStore(store, file);
  return { pin, expiresAt: new Date(expiresAtMs).toISOString(), role };
}

export async function setLanPairingRequired(
  required: boolean,
  file = lanStorePath(),
): Promise<boolean> {
  const store = readLanStore(file);
  store.requirePairing = required;
  await writeLanStore(store, file);
  return store.requirePairing;
}

export async function exchangePairingPin(
  pin: string,
  deviceName: string,
  nowMs = Date.now(),
  file = lanStorePath(),
): Promise<{ token: string; device: LanDevicePublic } | null> {
  const cleanPin = pin.replace(/\D+/g, '');
  if (cleanPin.length !== 6) return null;

  const store = readLanStore(file);
  const pending = store.pendingPin;
  if (!pending || pending.expiresAt <= nowMs) {
    if (pending) {
      store.pendingPin = null;
      await writeLanStore(store, file);
    }
    return null;
  }

  if (!safeEqualHex(sha256Hex(cleanPin), pending.pinHash)) return null;

  const rawToken = randomBytes(32).toString('base64url');
  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + LAN_DEVICE_TTL_MS).toISOString();
  const safeName = (deviceName || 'Perangkat LAN').trim().slice(0, 64) || 'Perangkat LAN';

  const record: LanDeviceRecord = {
    id: randomUUID(),
    name: safeName,
    role: pending.role,
    tokenHash: sha256Hex(rawToken),
    createdAt: nowIso,
    lastSeenAt: nowIso,
    expiresAt: expiresIso,
    revokedAt: null,
  };

  store.pendingPin = null;
  store.devices.unshift(record);
  if (store.devices.length > 50) {
    store.devices = store.devices.slice(0, 50);
  }
  await writeLanStore(store, file);
  return { token: rawToken, device: toPublicDevice(record, nowMs) };
}

export function verifyLanDeviceToken(
  token: string | undefined,
  nowMs = Date.now(),
  file = lanStorePath(),
): LanDevicePublic | null {
  if (!token || token.length < 16) return null;
  const store = readLanStore(file);
  const hashed = sha256Hex(token);
  const found = store.devices.find(
    (d) =>
      d.revokedAt === null &&
      new Date(d.expiresAt).getTime() > nowMs &&
      safeEqualHex(d.tokenHash, hashed),
  );
  return found ? toPublicDevice(found, nowMs) : null;
}

export async function revokeLanDevice(
  deviceId: string,
  nowMs = Date.now(),
  file = lanStorePath(),
): Promise<boolean> {
  const store = readLanStore(file);
  const target = store.devices.find((d) => d.id === deviceId && d.revokedAt === null);
  if (!target) return false;
  target.revokedAt = new Date(nowMs).toISOString();
  await writeLanStore(store, file);
  return true;
}

export async function revokeAllLanDevices(nowMs = Date.now(), file = lanStorePath()): Promise<number> {
  const store = readLanStore(file);
  let count = 0;
  const iso = new Date(nowMs).toISOString();
  for (const d of store.devices) {
    if (d.revokedAt === null) {
      d.revokedAt = iso;
      count += 1;
    }
  }
  store.pendingPin = null;
  await writeLanStore(store, file);
  return count;
}

export function getLanPairingSummary(nowMs = Date.now(), file = lanStorePath()) {
  const store = readLanStore(file);
  const pendingValid = Boolean(store.pendingPin && store.pendingPin.expiresAt > nowMs);
  return {
    requirePairing: store.requirePairing,
    hasActivePin: pendingValid,
    pinExpiresAt: pendingValid && store.pendingPin ? new Date(store.pendingPin.expiresAt).toISOString() : null,
    devices: store.devices.map((d) => toPublicDevice(d, nowMs)),
  };
}
