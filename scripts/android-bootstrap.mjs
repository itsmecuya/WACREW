#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Bootstrap daemon untuk menjalankan backend kolektor Node.js dan frontend
 * Next.js (standalone) bersama-sama di dalam lingkungan Android.
 *
 * Seluruh data runtime (pesan, auth WhatsApp, .credentials.json) disimpan di
 * direktori privat aplikasi melalui WAC_DATA_DIR / WAC_AUTH_DIR.
 */
const __dirname = dirname(fileURLToPath(import.meta.url));
const inProcessMode = process.argv.includes('--in-process');
const rootArg = process.argv.find((a) => a.startsWith('--bundle-root='))?.slice('--bundle-root='.length);
const rootDir = resolve(rootArg || process.env.WAC_BUNDLE_ROOT || join(__dirname, '..'));

const dataDir = resolve(process.env.WAC_DATA_DIR || join(rootDir, 'data'));
const authDir = resolve(process.env.WAC_AUTH_DIR || join(rootDir, 'auth'));
const groupsConfig = resolve(process.env.WAC_GROUPS_CONFIG || join(dataDir, 'groups.config.json'));
const port = String(process.env.PORT || '3000');
const host = String(process.env.HOST || '0.0.0.0');
const controlPort = String(process.env.WAC_CONTROL_PORT || '4310');

if (inProcessMode) {
  console.error(
    '[daemon] Mode JNI --in-process terdeteksi. `child_process.spawn(process.execPath)` ' +
      'tidak didukung di dalam shared library libnode.so; gunakan loader in-process atau executable PIE terpisah.',
  );
  process.exit(78);
}

mkdirSync(dataDir, { recursive: true });
mkdirSync(authDir, { recursive: true });

const backendNodeModules = join(rootDir, 'backend', 'node_modules');
const nodePath = [backendNodeModules, process.env.NODE_PATH].filter(Boolean).join(':');

const sharedEnv = {
  ...process.env,
  NODE_ENV: process.env.NODE_ENV || 'production',
  NODE_PATH: nodePath,
  PORT: port,
  HOST: host,
  HOSTNAME: host,
  WAC_DATA_DIR: dataDir,
  WAC_AUTH_DIR: authDir,
  WAC_GROUPS_CONFIG: groupsConfig,
  WAC_CONTROL_PORT: controlPort,
  TRANSCRIBE_BACKEND: process.env.TRANSCRIBE_BACKEND || 'openrouter',
  WAC_WHISPER_LANG: process.env.WAC_WHISPER_LANG || 'id',
};

const children = new Set();
let shuttingDown = false;

function startService(name, scriptPath, cwd, extraEnv = {}) {
  if (!existsSync(scriptPath)) {
    console.error(`[${name}] Entrypoint tidak ditemukan: ${scriptPath}`);
    return null;
  }

  console.log(`[${name}] Memulai: ${process.execPath} ${scriptPath}`);
  const child = spawn(process.execPath, [scriptPath], {
    cwd,
    env: { ...sharedEnv, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  children.add(child);
  child.stdout?.on('data', (chunk) => process.stdout.write(`[${name}] ${chunk}`));
  child.stderr?.on('data', (chunk) => process.stderr.write(`[${name}] ${chunk}`));

  child.on('exit', (code, signal) => {
    children.delete(child);
    console.log(`[${name}] Berhenti (code=${code ?? 'null'}, signal=${signal ?? 'null'})`);
    if (!shuttingDown && code !== 0) {
      shutdown(code || 1);
    }
  });

  return child;
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('[daemon] Menghentikan seluruh layanan...');

  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // proses mungkin sudah berhenti
    }
  }

  const forceTimer = setTimeout(() => {
    for (const child of children) {
      try {
        child.kill('SIGKILL');
      } catch {
        // abaikan
      }
    }
    process.exit(exitCode);
  }, 5000);
  forceTimer.unref?.();

  if (children.size === 0) {
    clearTimeout(forceTimer);
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const collectorEntry = join(rootDir, 'backend', 'dist', 'index.js');
const webStandaloneDir = join(rootDir, 'web');
const webEntry = join(webStandaloneDir, 'server.js');

const startedCollector = startService('collector', collectorEntry, join(rootDir, 'backend'));
const startedWeb = startService('web', webEntry, webStandaloneDir);

if (!startedCollector && !startedWeb) {
  console.error('[daemon] Tidak ada layanan yang berhasil dimulai.');
  process.exit(1);
}

console.log(`[daemon] Siap — Panel: http://127.0.0.1:${port} | Kolektor: http://127.0.0.1:${controlPort}/health`);
