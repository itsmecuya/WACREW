import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createAuthState,
  decryptAuthText,
  encryptAuthText,
  hasSavedSession,
  isAuthEncryptionEnabled,
} from './encrypted-auth-state.js';

describe('encrypted-auth-state (WhatsApp session persistence)', () => {
  const keyHex = 'c'.repeat(64);
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'wac-auth-enc-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('detects valid 32-byte master key configuration', () => {
    expect(isAuthEncryptionEnabled(keyHex)).toBe(true);
    expect(isAuthEncryptionEnabled('')).toBe(false);
    expect(isAuthEncryptionEnabled('short-key')).toBe(false);
  });

  it('encrypts with AES-256-GCM envelope and rejects wrong or missing key', () => {
    const raw = JSON.stringify({ registered: true, noiseKey: 'secret-material-xyz' });
    const encrypted = encryptAuthText(raw, keyHex);
    expect(encrypted).not.toContain('secret-material-xyz');
    const envelope = JSON.parse(encrypted) as { __encrypted: string };
    expect(envelope.__encrypted).toBe('aes-256-gcm-v1');
    expect(decryptAuthText(encrypted, keyHex)).toBe(raw);
    expect(() => decryptAuthText(encrypted, 'd'.repeat(64))).toThrow();
    expect(() => decryptAuthText(encrypted, '')).toThrow();
  });

  it('reads legacy plaintext JSON transparently even when encryption key is set', () => {
    const legacy = JSON.stringify({ registered: true });
    expect(decryptAuthText(legacy, keyHex)).toBe(legacy);
  });

  it('persists and restores Baileys creds encrypted via saveCreds', async () => {
    const authDir = join(dir, 'auth');
    expect(hasSavedSession(authDir)).toBe(false);

    const first = await createAuthState(authDir, keyHex);
    expect(first.encrypted).toBe(true);
    first.state.creds.registered = true;
    first.state.creds.platform = 'android-host';
    await first.saveCreds();

    expect(hasSavedSession(authDir)).toBe(true);
    const onDisk = await readFile(join(authDir, 'creds.json'), 'utf8');
    expect(onDisk).not.toContain('android-host');
    expect(JSON.parse(onDisk).__encrypted).toBe('aes-256-gcm-v1');

    // Simulasi restart engine: sesi harus pulih kembali dari penyimpanan terenkripsi.
    const restored = await createAuthState(authDir, keyHex);
    expect(restored.state.creds.registered).toBe(true);
    expect(restored.state.creds.platform).toBe('android-host');
  });

  it('persists, reads, and removes Signal keys encrypted with BufferJSON fidelity', async () => {
    const authDir = join(dir, 'auth-keys');
    const { state } = await createAuthState(authDir, keyHex);
    const keyBuf = Buffer.from([1, 2, 3, 4, 5]);
    await state.keys.set({
      'pre-key': {
        '42': { public: keyBuf, private: keyBuf },
      },
    });
    const rawFile = await readFile(join(authDir, 'pre-key-42.json'), 'utf8');
    expect(JSON.parse(rawFile).__encrypted).toBe('aes-256-gcm-v1');

    const loaded = await state.keys.get('pre-key', ['42']);
    expect(Buffer.isBuffer(loaded['42']?.public)).toBe(true);
    expect(loaded['42']?.public.equals(keyBuf)).toBe(true);

    await state.keys.set({ 'pre-key': { '42': null } });
    const afterDelete = await state.keys.get('pre-key', ['42']);
    expect(afterDelete['42']).toBeNull();
  });

  it('migrates cleanly when legacy plaintext creds.json already exists', async () => {
    const authDir = join(dir, 'auth-legacy');
    await mkdir(authDir, { recursive: true });
    await writeFile(
      join(authDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: '628111@s.whatsapp.net' } }),
      'utf8',
    );

    const loaded = await createAuthState(authDir, keyHex);
    expect(loaded.state.creds.registered).toBe(true);
    await loaded.saveCreds();
    const migrated = await readFile(join(authDir, 'creds.json'), 'utf8');
    expect(JSON.parse(migrated).__encrypted).toBe('aes-256-gcm-v1');
  });

  it('uses a unique random nonce (IV) for every encryption write', () => {
    const raw = JSON.stringify({ registered: true });
    const e1 = JSON.parse(encryptAuthText(raw, keyHex)) as { iv: string; data: string };
    const e2 = JSON.parse(encryptAuthText(raw, keyHex)) as { iv: string; data: string };
    expect(e1.iv).not.toBe(e2.iv);
    expect(e1.data).not.toBe(e2.data);
  });

  it('serializes concurrent saveCreds calls cleanly without corrupting creds.json', async () => {
    const authDir = join(dir, 'auth-concurrent');
    const auth = await createAuthState(authDir, keyHex);
    await Promise.all(
      Array.from({ length: 10 }, async (_, idx) => {
        auth.state.creds.platform = `run-${idx}`;
        await auth.saveCreds();
      }),
    );
    const restored = await createAuthState(authDir, keyHex);
    expect(restored.state.creds.platform).toMatch(/^run-\d$/);
  });

  it('rejects incomplete or corrupted encrypted envelopes without deleting creds.json', async () => {
    const authDir = join(dir, 'auth-corrupt');
    await mkdir(authDir, { recursive: true });
    const credsPath = join(authDir, 'creds.json');
    await writeFile(
      credsPath,
      JSON.stringify({ __encrypted: 'aes-256-gcm-v1', iv: 'abc' }),
      'utf8',
    );

    await expect(createAuthState(authDir, keyHex)).rejects.toThrow();
    expect(hasSavedSession(authDir)).toBe(true);

    // Simulasi ciphertext rusak / salah kunci: file sesi tidak boleh terhapus.
    const valid = encryptAuthText(JSON.stringify({ registered: true }), keyHex);
    await writeFile(credsPath, valid, 'utf8');
    await expect(createAuthState(authDir, 'f'.repeat(64))).rejects.toThrow(
      /tidak dapat didekripsi/i,
    );
    expect(hasSavedSession(authDir)).toBe(true);
  });

  it('keeps existing creds.json untouched if a simulated crash leaves a partial .tmp file', async () => {
    const authDir = join(dir, 'auth-crash');
    const auth = await createAuthState(authDir, keyHex);
    auth.state.creds.registered = true;
    auth.state.creds.platform = 'stable-before-crash';
    await auth.saveCreds();

    // Sisa file .tmp dari crash migrasi sebelumnya tidak boleh merusak pembacaan creds.json.
    await writeFile(join(authDir, 'creds.json.tmp.9999.1'), '{"partial', 'utf8');

    const restored = await createAuthState(authDir, keyHex);
    expect(restored.state.creds.registered).toBe(true);
    expect(restored.state.creds.platform).toBe('stable-before-crash');
  });
});
