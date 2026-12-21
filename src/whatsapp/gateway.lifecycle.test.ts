import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DisconnectReason } from 'baileys';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GatewayStatus } from '../core/message.js';
import { BaileysGateway, sanitizeConnectionError } from './gateway.js';

describe('BaileysGateway lifecycle & pairing controls', () => {
  let base: string;
  let authDir: string;
  let dataDir: string;

  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'wac-gw-life-'));
    authDir = join(base, 'auth');
    dataDir = join(base, 'data');
    await mkdir(authDir, { recursive: true });
    await mkdir(dataDir, { recursive: true });
    await writeFile(join(authDir, 'creds.json'), '{"registered":true}', 'utf8');
  });

  afterEach(async () => {
    await rm(base, { recursive: true, force: true });
  });

  function setupGateway() {
    const gw = new BaileysGateway(authDir, dataDir);
    const statuses: GatewayStatus[] = [];
    gw.onStatus((s) => statuses.push(s));
    const connectStub = vi.fn().mockResolvedValue(undefined);
    const logoutStub = vi.fn().mockResolvedValue(undefined);
    const endStub = vi.fn();
    const requestPairingCode = vi.fn().mockResolvedValue('WXYZ1234');
    const priv = gw as unknown as {
      connect: typeof connectStub;
      sock: {
        logout: typeof logoutStub;
        end: typeof endStub;
        requestPairingCode: typeof requestPairingCode;
        ev: { removeAllListeners: ReturnType<typeof vi.fn> };
        user?: { id?: string };
      } | null;
      currentConnection?: string;
    };
    priv.connect = connectStub;
    priv.sock = {
      logout: logoutStub,
      end: endStub,
      requestPairingCode,
      ev: { removeAllListeners: vi.fn() },
      user: { id: '628123456789:1@s.whatsapp.net' },
    };
    return { gw, statuses, connectStub, logoutStub, endStub, requestPairingCode, priv };
  }

  it('disconnectNow keeps session credentials intact and marks manualDisconnect', async () => {
    const { gw, statuses, endStub } = setupGateway();
    const snap = await gw.disconnectNow();
    expect(endStub).toHaveBeenCalledTimes(1);
    expect(snap.connection).toBe('close');
    expect(snap.manualDisconnect).toBe(true);
    expect(snap.hasSession).toBe(true);
    await expect(access(authDir)).resolves.toBeUndefined();
    expect(statuses.some((s) => s.connection === 'close' && s.manualDisconnect === true)).toBe(
      true,
    );
  });

  it('connectNow and reconnectNow clear manualDisconnect and reconnect keeping session', async () => {
    const { gw, connectStub } = setupGateway();
    await gw.disconnectNow();
    const snap = await gw.reconnectNow();
    expect(connectStub).toHaveBeenCalledTimes(1);
    expect(snap.manualDisconnect).toBe(false);
    expect(snap.hasSession).toBe(true);
    await expect(access(authDir)).resolves.toBeUndefined();
  });

  it('logoutSession calls sock.logout, archives authDir, emits logged_out, and restarts connect', async () => {
    const { gw, statuses, logoutStub, connectStub } = setupGateway();
    await gw.logoutSession();
    expect(logoutStub).toHaveBeenCalledTimes(1);
    expect(connectStub).toHaveBeenCalledTimes(1);
    await expect(access(authDir)).rejects.toThrow();
    expect(statuses.some((s) => s.connection === 'logged_out')).toBe(true);
  });

  it('requestPairingCodeFor validates phone, calls real Baileys method, and emits pairingCode', async () => {
    const { gw, statuses, requestPairingCode, priv } = setupGateway();
    priv.currentConnection = 'qr';

    await expect(gw.requestPairingCodeFor('123')).rejects.toThrow();
    await expect(gw.requestPairingCodeFor('08123456789')).rejects.toThrow(/kode negara/i);
    const res = await gw.requestPairingCodeFor('+62 812-3456-789');
    expect(res.code).toBe('WXYZ1234');
    expect(requestPairingCode).toHaveBeenCalledWith('628123456789');
    expect(statuses.at(-1)?.pairingCode).toBe('WXYZ1234');

    priv.currentConnection = 'open';
    await expect(gw.requestPairingCodeFor('628123456789')).rejects.toThrow();
  });

  it('requestPairingCodeFor refuses when session is already authenticated', async () => {
    const { gw, requestPairingCode, priv } = setupGateway();
    priv.currentConnection = 'connecting';
    (gw as unknown as { authenticated: boolean }).authenticated = true;
    await expect(gw.requestPairingCodeFor('628123456789')).rejects.toThrow(/terautentikasi/i);
    expect(requestPairingCode).not.toHaveBeenCalled();
  });

  it('sanitizeConnectionError returns safe Indonesian messages and redacts tokens', () => {
    expect(sanitizeConnectionError(undefined, DisconnectReason.loggedOut)).toContain('Sesi');
    expect(sanitizeConnectionError(undefined, DisconnectReason.connectionLost)).toContain(
      'Jaringan',
    );
    const redacted = sanitizeConnectionError(
      new Error('Failed with Bearer supersecrettoken123 and sk-1234567890abcdef'),
    );
    expect(redacted).not.toContain('supersecrettoken123');
    expect(redacted).not.toContain('sk-1234567890abcdef');
  });
});
