import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  checkLanRateLimit,
  createPairingPin,
  exchangePairingPin,
  getLanPairingSummary,
  isLoopbackAddress,
  resetLanRateLimits,
  revokeAllLanDevices,
  revokeLanDevice,
  setLanPairingRequired,
  verifyLanDeviceToken,
} from './lan-auth';

describe('lan-auth', () => {
  let dir: string;
  let storeFile: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'wacrew-lan-test-'));
    storeFile = join(dir, '.lan-devices.json');
    resetLanRateLimits();
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    resetLanRateLimits();
  });

  it('recognizes loopback addresses only', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('127.0.0.1:3000')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('[::1]')).toBe(true);
    expect(isLoopbackAddress('[::1]:3000')).toBe(true);
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('::FFFF:127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('[::ffff:127.0.0.1]:3000')).toBe(true);
    expect(isLoopbackAddress('localhost')).toBe(true);
    expect(isLoopbackAddress('localhost:3000')).toBe(true);
    expect(isLoopbackAddress('192.168.1.45')).toBe(false);
    expect(isLoopbackAddress('10.0.0.5')).toBe(false);
    expect(isLoopbackAddress('::ffff:192.168.1.45')).toBe(false);
    expect(isLoopbackAddress('[::1')).toBe(false);
    expect(isLoopbackAddress('')).toBe(false);
    expect(isLoopbackAddress(null)).toBe(false);
  });

  it('creates a single-use 6-digit pairing PIN and exchanges it for a revocable device token', async () => {
    const now = 1_700_000_000_000;
    const { pin } = await createPairingPin('operator', now, storeFile);
    expect(pin).toMatch(/^\d{6}$/);

    const paired = await exchangePairingPin(pin, 'Tablet Kantor', now + 1000, storeFile);
    expect(paired).not.toBeNull();
    expect(paired?.device.name).toBe('Tablet Kantor');
    expect(paired?.device.active).toBe(true);

    expect(await exchangePairingPin(pin, 'Penyusup', now + 2000, storeFile)).toBeNull();

    const verified = verifyLanDeviceToken(paired?.token, now + 5000, storeFile);
    expect(verified?.id).toBe(paired?.device.id);

    expect(await revokeLanDevice(paired!.device.id, now + 6000, storeFile)).toBe(true);
    expect(verifyLanDeviceToken(paired?.token, now + 7000, storeFile)).toBeNull();
  });

  it('rejects expired pairing PIN and supports revoke-all and pairing toggle', async () => {
    const now = 1_700_000_000_000;
    const { pin } = await createPairingPin('viewer', now, storeFile);
    expect(await exchangePairingPin(pin, 'Late', now + 10 * 60 * 1000, storeFile)).toBeNull();

    await setLanPairingRequired(true, storeFile);
    const p2 = await createPairingPin('operator', now, storeFile);
    const dev = await exchangePairingPin(p2.pin, 'Laptop', now + 100, storeFile);
    expect(dev).not.toBeNull();

    const summary = getLanPairingSummary(now + 200, storeFile);
    expect(summary.requirePairing).toBe(true);
    expect(summary.devices.length).toBe(1);

    expect(await revokeAllLanDevices(now + 300, storeFile)).toBe(1);
    expect(verifyLanDeviceToken(dev?.token, now + 400, storeFile)).toBeNull();
  });

  it('enforces sliding-window per-IP rate limiting', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 5; i++) {
      expect(checkLanRateLimit('192.168.1.9', t0 + i * 100).allowed).toBe(true);
    }
    const blocked = checkLanRateLimit('192.168.1.9', t0 + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    expect(checkLanRateLimit('192.168.1.10', t0 + 1000).allowed).toBe(true);
    expect(checkLanRateLimit('192.168.1.9', t0 + 61_000).allowed).toBe(true);
  });
});
