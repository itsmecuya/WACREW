import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { safeDataPath } from './paths';

const ENVELOPE_TAG = 'aes-256-gcm-v1';

interface EncryptedEnvelope {
  __encrypted: typeof ENVELOPE_TAG;
  iv: string;
  tag: string;
  data: string;
}

function deriveSecretKey(secret = process.env.WAC_SECRET_KEY): Buffer | null {
  const clean = secret?.trim();
  if (!clean) return null;
  if (/^[0-9a-fA-F]{64}$/.test(clean)) return Buffer.from(clean, 'hex');
  return createHash('sha256').update(clean, 'utf8').digest();
}

export function apakahEnkripsiAktif(): boolean {
  return deriveSecretKey() !== null;
}

function isEncryptedEnvelope(raw: unknown): raw is EncryptedEnvelope {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.__encrypted === ENVELOPE_TAG &&
    typeof obj.iv === 'string' &&
    typeof obj.tag === 'string' &&
    typeof obj.data === 'string'
  );
}

export function enkripsiPayload(dados: Record<string, string>, secret?: string): string {
  const key = deriveSecretKey(secret);
  const plain = `${JSON.stringify(dados, null, 2)}\n`;
  if (!key) return plain;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const envObj: EncryptedEnvelope = {
    __encrypted: ENVELOPE_TAG,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
  return `${JSON.stringify(envObj, null, 2)}\n`;
}

export function dekripsiPayload(rawText: string, secret?: string): unknown {
  const parsed = JSON.parse(rawText) as unknown;
  if (!isEncryptedEnvelope(parsed)) return parsed;
  const key = deriveSecretKey(secret);
  if (!key) throw new Error('WAC_SECRET_KEY diperlukan untuk mendekripsi .credentials.json.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(parsed.data, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  return JSON.parse(plain) as unknown;
}

export type GrupoKredensial = 'ai' | 'transkripsi' | 'google' | 'keamanan';

export interface OpsiKredensial {
  value: string;
  label: string;
}

export interface DefinicaoKredensial {
  key: ChaveKredensial;
  label: string;
  grupo: GrupoKredensial;
  descricao: string;
  secreto: boolean;
  placeholder?: string;
  opcoes?: ReadonlyArray<OpsiKredensial>;
  url?: boolean;
}

export const DEFINICOES_KREDENSIAL = [
  {
    key: 'COPILOT_PROVIDER',
    label: 'Penyedia AI Kopilot',
    grupo: 'ai',
    descricao: 'Pilih otomatis, OpenAI-compatible (OpenRouter/Ollama), atau Anthropic.',
    secreto: false,
    opcoes: [
      { value: '', label: 'Otomatis (sesuai kunci yang terpasang)' },
      { value: 'openai', label: 'OpenAI-compatible / OpenRouter' },
      { value: 'anthropic', label: 'Anthropic (Claude)' },
    ],
  },
  {
    key: 'OPENROUTER_API_KEY',
    label: 'OpenRouter API Key',
    grupo: 'ai',
    descricao: 'Dipakai untuk transkripsi audio cloud, analisis video, dan evaluasi gaya pesan.',
    secreto: true,
    placeholder: 'sk-or-v1-...',
  },
  {
    key: 'COPILOT_OPENAI_API_KEY',
    label: 'Kopilot API Key (OpenAI / OpenRouter)',
    grupo: 'ai',
    descricao: 'Kunci untuk fitur Kopilot AI berbasis endpoint OpenAI-compatible.',
    secreto: true,
    placeholder: 'sk-or-v1-... atau sk-...',
  },
  {
    key: 'COPILOT_OPENAI_BASE_URL',
    label: 'Base URL Kopilot (OpenAI-compatible)',
    grupo: 'ai',
    descricao: 'Kosongkan untuk default OpenRouter (https://openrouter.ai/api/v1).',
    secreto: false,
    placeholder: 'https://openrouter.ai/api/v1',
    url: true,
  },
  {
    key: 'COPILOT_OPENAI_MODEL',
    label: 'Model Kopilot (Utama)',
    grupo: 'ai',
    descricao: 'Default: openai/gpt-4o-mini.',
    secreto: false,
    placeholder: 'openai/gpt-4o-mini',
  },
  {
    key: 'COPILOT_OPENAI_MODEL_DRAFT',
    label: 'Model Kopilot (Draf Balasan)',
    grupo: 'ai',
    descricao: 'Opsional. Kosongkan untuk memakai model utama.',
    secreto: false,
    placeholder: 'openai/gpt-4o-mini',
  },
  {
    key: 'ANTHROPIC_API_KEY',
    label: 'Anthropic API Key',
    grupo: 'ai',
    descricao: 'Alternatif jika memakai Claude langsung tanpa OpenRouter.',
    secreto: true,
    placeholder: 'sk-ant-...',
  },
  {
    key: 'COPILOT_ANTHROPIC_MODEL',
    label: 'Model Anthropic (Utama)',
    grupo: 'ai',
    descricao: 'Default: claude-haiku-4-5.',
    secreto: false,
    placeholder: 'claude-haiku-4-5',
  },
  {
    key: 'COPILOT_ANTHROPIC_MODEL_DRAFT',
    label: 'Model Anthropic (Draf Balasan)',
    grupo: 'ai',
    descricao: 'Opsional. Kosongkan untuk memakai model utama.',
    secreto: false,
    placeholder: 'claude-haiku-4-5',
  },
  {
    key: 'TRANSCRIBE_BACKEND',
    label: 'Mesin Transkripsi Audio',
    grupo: 'transkripsi',
    descricao: 'Di Android, gunakan OpenRouter (cloud) karena MLX hanya tersedia di macOS Apple Silicon.',
    secreto: false,
    opcoes: [
      { value: '', label: 'Otomatis (OpenRouter di Android/Linux)' },
      { value: 'openrouter', label: 'OpenRouter STT (disarankan di Android)' },
      { value: 'whispercpp', label: 'whisper.cpp lokal' },
      { value: 'mlx', label: 'MLX Whisper (khusus Mac Apple Silicon)' },
    ],
  },
  {
    key: 'TRANSCRIBE_OPENROUTER_MODEL',
    label: 'Model STT OpenRouter',
    grupo: 'transkripsi',
    descricao: 'Default: elevenlabs/scribe-v2.',
    secreto: false,
    placeholder: 'elevenlabs/scribe-v2',
  },
  {
    key: 'WAC_WHISPER_LANG',
    label: 'Bahasa Transkripsi Default',
    grupo: 'transkripsi',
    descricao: 'Kode ISO 2 huruf, contoh: id (Indonesia), en (Inggris), auto.',
    secreto: false,
    placeholder: 'id',
  },
  {
    key: 'GOOGLE_CLIENT_ID',
    label: 'Google OAuth Client ID',
    grupo: 'google',
    descricao: 'Untuk sinkronisasi Google Kalender dari halaman Agenda.',
    secreto: false,
    placeholder: '123456-xxxx.apps.googleusercontent.com',
  },
  {
    key: 'GOOGLE_CLIENT_SECRET',
    label: 'Google OAuth Client Secret',
    grupo: 'google',
    descricao: 'Pasangan rahasia dari Client ID Google Cloud Console.',
    secreto: true,
    placeholder: 'GOCSPX-...',
  },
  {
    key: 'CONTROL_TOKEN',
    label: 'Control API Bearer Token',
    grupo: 'keamanan',
    descricao: 'Token Bearer untuk melindungi endpoint /api/control/*.',
    secreto: true,
    placeholder: 'Masukkan token acak yang kuat',
  },
  {
    key: 'WAC_PLANTAO_TOKEN',
    label: 'Token Jaga (Plantao)',
    grupo: 'keamanan',
    descricao: 'Opsional. Dipakai oleh pengawas/webhook eksternal kolektor.',
    secreto: true,
    placeholder: 'Opsional',
  },
] as const;

export type ChaveKredensial = (typeof DEFINICOES_KREDENSIAL)[number]['key'];

export const GRUPOS_KREDENSIAL: ReadonlyArray<{ id: GrupoKredensial; judul: string; deskripsi: string }> = [
  {
    id: 'ai',
    judul: 'AI & Kopilot',
    deskripsi: 'Kunci API penyedia model bahasa untuk saran balasan, ringkasan, dan analisis.',
  },
  {
    id: 'transkripsi',
    judul: 'Transkripsi Audio',
    deskripsi: 'Pengaturan transkripsi pesan suara WhatsApp. Di Android, pilih OpenRouter STT.',
  },
  {
    id: 'google',
    judul: 'Google Kalender (OAuth)',
    deskripsi: 'Kredensial OAuth untuk menghubungkan jadwal di menu Agenda.',
  },
  {
    id: 'keamanan',
    judul: 'Keamanan & Token Kontrol',
    deskripsi: 'Token autentikasi untuk integrasi API lokal/eksternal.',
  },
];

const MAPA_DEFINICOES = new Map<string, (typeof DEFINICOES_KREDENSIAL)[number]>(
  DEFINICOES_KREDENSIAL.map((d) => [d.key, d]),
);

const MAX_VALOR_LEN = 2048;

export interface StatusKredensialItem {
  key: ChaveKredensial;
  label: string;
  grupo: GrupoKredensial;
  descricao: string;
  secreto: boolean;
  placeholder?: string;
  opcoes?: ReadonlyArray<OpsiKredensial>;
  terpasang: boolean;
  sumber: 'app' | 'env' | 'none';
  nilaiTampil: string;
  petunjukRahasia: string | null;
}

export function caminhoKredensial(): string {
  return safeDataPath('.credentials.json');
}

type CacheState = { path: string; mtimeMs: number; size: number; data: Record<string, string> };
let cache: CacheState | null = null;

function lerArquivoBrutoSync(): Record<string, string> {
  const file = caminhoKredensial();
  try {
    if (!existsSync(file)) {
      cache = { path: file, mtimeMs: 0, size: 0, data: {} };
      return {};
    }
    const st = statSync(file);
    if (cache && cache.path === file && cache.mtimeMs === st.mtimeMs && cache.size === st.size) {
      return cache.data;
    }
    const raw = dekripsiPayload(readFileSync(file, 'utf8'));
    const bersih: Record<string, string> = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (MAPA_DEFINICOES.has(k) && typeof v === 'string' && v.trim()) {
          bersih[k] = v.trim();
        }
      }
    }
    cache = { path: file, mtimeMs: st.mtimeMs, size: st.size, data: bersih };
    return bersih;
  } catch {
    return {};
  }
}

/**
 * Mengambil nilai konfigurasi server-side dengan prioritas:
 * 1. Nilai tersimpan dari UI aplikasi (DATA_DIR/.credentials.json)
 * 2. Variabel lingkungan proses (process.env)
 */
export function ambilEnv(nome: ChaveKredensial): string | undefined {
  const dariFile = lerArquivoBrutoSync()[nome];
  if (dariFile) return dariFile;
  const dariEnv = process.env[nome]?.trim();
  return dariEnv || undefined;
}

/** Menyamarkan rahasia: tidak pernah mengembalikan kunci asli ke browser. */
export function samarkanRahasia(valor: string): string {
  const limpo = valor.trim();
  if (!limpo) return '';
  if (limpo.length <= 8) return '••••••••';
  return `••••${limpo.slice(-4)}`;
}

export function lerKredensialStatus(): StatusKredensialItem[] {
  const arquivo = lerArquivoBrutoSync();
  return DEFINICOES_KREDENSIAL.map((d) => {
    const valApp = arquivo[d.key];
    const valEnv = process.env[d.key]?.trim() || undefined;
    const efetivo = valApp ?? valEnv;
    const sumber: StatusKredensialItem['sumber'] = valApp ? 'app' : valEnv ? 'env' : 'none';
    return {
      key: d.key,
      label: d.label,
      grupo: d.grupo,
      descricao: d.descricao,
      secreto: d.secreto,
      ...('placeholder' in d ? { placeholder: d.placeholder } : {}),
      ...('opcoes' in d ? { opcoes: d.opcoes } : {}),
      terpasang: Boolean(efetivo),
      sumber,
      nilaiTampil: !d.secreto && efetivo ? efetivo : '',
      petunjukRahasia: d.secreto && efetivo ? samarkanRahasia(efetivo) : null,
    };
  });
}

function validarValor(def: (typeof DEFINICOES_KREDENSIAL)[number], bruto: string): string {
  const v = bruto.trim();
  if (v.length > MAX_VALOR_LEN) {
    throw new Error(`Nilai untuk ${def.label} terlalu panjang (maksimal ${MAX_VALOR_LEN} karakter).`);
  }
  if (/[\r\n\0]/.test(v)) {
    throw new Error(`Nilai untuk ${def.label} mengandung karakter yang tidak diizinkan.`);
  }
  if (v && 'opcoes' in def && def.opcoes) {
    const boleh = new Set<string>(def.opcoes.map((o) => o.value));
    if (!boleh.has(v)) {
      throw new Error(`Pilihan untuk ${def.label} tidak valid.`);
    }
  }
  if (v && 'url' in def && def.url) {
    let parsed: URL;
    try {
      parsed = new URL(v);
    } catch {
      throw new Error(`${def.label} harus berupa URL lengkap yang valid (http:// atau https://).`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`${def.label} hanya mendukung protokol http:// atau https://.`);
    }
  }
  return v;
}

async function gravarArquivo(dados: Record<string, string>): Promise<void> {
  const file = caminhoKredensial();
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}`;
  const conteudo = enkripsiPayload(dados);
  await writeFile(tmp, conteudo, { encoding: 'utf8', mode: 0o600 });
  await chmod(tmp, 0o600).catch(() => undefined);
  await rename(tmp, file);
  await chmod(file, 0o600).catch(() => undefined);
  cache = null;
}

export async function simpanKredensial(input: {
  valores?: Record<string, unknown>;
  remover?: unknown[];
}): Promise<StatusKredensialItem[]> {
  const atual = { ...lerArquivoBrutoSync() };

  if (input.remover !== undefined) {
    if (!Array.isArray(input.remover)) throw new Error('Daftar penghapusan tidak valid.');
    for (const key of input.remover) {
      if (typeof key !== 'string' || !MAPA_DEFINICOES.has(key)) {
        throw new Error(`Kunci tidak dikenal: ${String(key)}`);
      }
      delete atual[key];
    }
  }

  if (input.valores !== undefined) {
    if (!input.valores || typeof input.valores !== 'object' || Array.isArray(input.valores)) {
      throw new Error('Format data kredensial tidak valid.');
    }
    for (const [key, raw] of Object.entries(input.valores)) {
      const def = MAPA_DEFINICOES.get(key);
      if (!def) throw new Error(`Kunci tidak dikenal: ${key}`);
      if (typeof raw !== 'string') throw new Error(`Nilai untuk ${def.label} harus berupa teks.`);
      const limpo = validarValor(def, raw);
      if (def.secreto) {
        // Kosong pada kolom rahasia berarti pertahankan nilai lama.
        if (limpo) atual[key] = limpo;
      } else if (limpo) {
        atual[key] = limpo;
      } else {
        delete atual[key];
      }
    }
  }

  await gravarArquivo(atual);
  return lerKredensialStatus();
}
