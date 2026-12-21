import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  type AuthenticationCreds,
  type AuthenticationState,
  BufferJSON,
  initAuthCreds,
  proto,
  type SignalDataTypeMap,
  useMultiFileAuthState,
} from 'baileys';

const ENVELOPE_VERSION = 'aes-256-gcm-v1';
const IV_BYTES = 12;

interface EncryptedEnvelope {
  __encrypted: typeof ENVELOPE_VERSION;
  iv: string;
  tag: string;
  data: string;
}

function parseMasterKey(secretKeyHex: string | undefined): Buffer | null {
  const clean = (secretKeyHex ?? '').trim();
  if (!clean) return null;
  if (/^[0-9a-fA-F]{64}$/.test(clean)) {
    return Buffer.from(clean, 'hex');
  }
  const b64 = Buffer.from(clean, 'base64');
  if (b64.length === 32) return b64;
  return null;
}

export function isAuthEncryptionEnabled(secretKeyHex = process.env.WAC_SECRET_KEY): boolean {
  return parseMasterKey(secretKeyHex) !== null;
}

export function hasSavedSession(authDir: string): boolean {
  return existsSync(join(authDir, 'creds.json'));
}

export function encryptAuthText(plaintext: string, secretKeyHex: string | undefined): string {
  const key = parseMasterKey(secretKeyHex);
  if (!key) return plaintext;
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const envelope: EncryptedEnvelope = {
    __encrypted: ENVELOPE_VERSION,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
  return JSON.stringify(envelope);
}

export function decryptAuthText(raw: string, secretKeyHex: string | undefined): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return raw;
  }
  if (
    parsed &&
    typeof parsed === 'object' &&
    (parsed as Partial<EncryptedEnvelope>).__encrypted === ENVELOPE_VERSION
  ) {
    const env = parsed as Partial<EncryptedEnvelope>;
    if (
      typeof env.iv !== 'string' ||
      !env.iv ||
      typeof env.tag !== 'string' ||
      !env.tag ||
      typeof env.data !== 'string' ||
      !env.data
    ) {
      throw new Error('Format file sesi WhatsApp terenkripsi tidak lengkap atau rusak.');
    }
    const key = parseMasterKey(secretKeyHex);
    if (!key) {
      throw new Error('Kunci enkripsi sesi WhatsApp (WAC_SECRET_KEY) tidak tersedia.');
    }
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(env.iv, 'base64'));
      decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(env.data, 'base64')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      throw new Error(
        'Sesi WhatsApp terenkripsi tidak dapat didekripsi. File sesi tetap dipertahankan.',
      );
    }
  }
  return raw;
}

function fixFileName(file: string): string {
  return file.replace(/\//g, '__').replace(/:/g, '-');
}

async function writeFileAtomicPrivate(filePath: string, content: string): Promise<void> {
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}`;
  try {
    await writeFile(tmp, content, { encoding: 'utf8', mode: 0o600 });
    await chmod(tmp, 0o600).catch(() => undefined);
    await rename(tmp, filePath);
    await chmod(filePath, 0o600).catch(() => undefined);
  } catch (err) {
    await unlink(tmp).catch(() => undefined);
    throw err;
  }
}

/**
 * Auth state Baileys dengan enkripsi AES-256-GCM at-rest ketika `WAC_SECRET_KEY`
 * tersedia (mis. dari Android Keystore). Membaca file plaintext lama secara
 * transparan dan tetap menggunakan `saveCreds` untuk menyimpan perubahan sesi.
 * Bila `WAC_SECRET_KEY` tidak diisi, langsung memakai `useMultiFileAuthState`.
 */
export async function createAuthState(
  authDir: string,
  secretKeyHex = process.env.WAC_SECRET_KEY,
): Promise<{ state: AuthenticationState; saveCreds: () => Promise<void>; encrypted: boolean }> {
  const key = parseMasterKey(secretKeyHex);
  if (!key) {
    const base = await useMultiFileAuthState(authDir);
    return { ...base, encrypted: false };
  }

  await mkdir(authDir, { recursive: true });
  const fileQueues = new Map<string, Promise<unknown>>();

  const runQueued = <T>(file: string, fn: () => Promise<T>): Promise<T> => {
    const prev = fileQueues.get(file) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(fn);
    fileQueues.set(file, next);
    return next.finally(() => {
      if (fileQueues.get(file) === next) fileQueues.delete(file);
    });
  };

  const writeData = (data: unknown, file: string): Promise<void> => {
    const filePath = join(authDir, fixFileName(file));
    return runQueued(filePath, async () => {
      const serialized = JSON.stringify(data, BufferJSON.replacer);
      const encoded = encryptAuthText(serialized, secretKeyHex);
      await writeFileAtomicPrivate(filePath, encoded);
    });
  };

  const readData = (file: string): Promise<unknown> => {
    const filePath = join(authDir, fixFileName(file));
    return runQueued(filePath, async () => {
      try {
        const raw = await readFile(filePath, 'utf8');
        const plaintext = decryptAuthText(raw, secretKeyHex);
        return JSON.parse(plaintext, BufferJSON.reviver) as unknown;
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
        throw err;
      }
    });
  };

  const removeData = (file: string): Promise<void> => {
    const filePath = join(authDir, fixFileName(file));
    return runQueued(filePath, async () => {
      try {
        await unlink(filePath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
      }
    });
  };

  const creds = ((await readData('creds.json')) as AuthenticationCreds | null) ?? initAuthCreds();

  return {
    encrypted: true,
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
          const data: { [id: string]: SignalDataTypeMap[T] } = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}.json`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(
                  value as Record<string, unknown>,
                );
              }
              data[id] = value as SignalDataTypeMap[T];
            }),
          );
          return data;
        },
        set: async (data) => {
          const tasks: Promise<void>[] = [];
          for (const category of Object.keys(data) as (keyof SignalDataTypeMap)[]) {
            const entries = data[category];
            if (!entries) continue;
            for (const id of Object.keys(entries)) {
              const value = entries[id];
              const file = `${category}-${id}.json`;
              tasks.push(value ? writeData(value, file) : removeData(file));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: async () => {
      await writeData(creds, 'creds.json');
    },
  };
}
