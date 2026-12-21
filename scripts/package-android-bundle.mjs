#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Mengemas hasil build backend Node.js (`dist/` + production `node_modules`) dan
 * frontend Next.js (`web/.next/standalone` + static + public) menjadi satu arsip
 * siap pakai untuk dibundel ke dalam APK Android
 * (`android/app/build/generated/wacrew-assets/`).
 *
 * Penggunaan:
 *   node scripts/package-android-bundle.mjs [--skip-build] [--skip-backend-deps] [--out <dir>]
 *
 * Tidak pernah menyertakan `.env`, `data/`, `auth/`, atau `groups.config.json`
 * agar tidak ada kredensial lokal yang ikut terbawa ke dalam APK.
 */
const args = process.argv.slice(2);
const skipBuild = args.includes('--skip-build');
const skipBackendDeps = args.includes('--skip-backend-deps');
const outIdx = args.indexOf('--out');

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const outDir = resolve(
  outIdx >= 0 && args[outIdx + 1]
    ? args[outIdx + 1]
    : join(repoRoot, 'android', 'app', 'build', 'generated', 'wacrew-assets'),
);
const stageDir = join(outDir, 'stage');
const archiveAssetsDir = join(outDir, 'assets');
const zipPath = join(archiveAssetsDir, 'wacrew-bundle.zip');
const versionPath = join(archiveAssetsDir, 'wacrew-bundle.version');

function run(cmd, cmdArgs, cwd, extraEnv = {}) {
  console.log(`> ${cmd} ${cmdArgs.join(' ')}`);
  execFileSync(cmd, cmdArgs, {
    cwd,
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit',
  });
}

function hasCommand(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Menyalin dependency runtime produksi backend (beserta patch dari patch-package)
 * tanpa memerlukan akses internet menggunakan daftar `npm ls --omit=dev --all --parseable`.
 */
function stageBackendProdNodeModules(destBackendDir) {
  const rootNodeModules = join(repoRoot, 'node_modules');
  if (!existsSync(rootNodeModules)) {
    throw new Error('node_modules backend tidak ditemukan. Jalankan `npm install` terlebih dahulu.');
  }

  let output = '';
  try {
    output = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    // npm ls dapat mengembalikan exit code non-zero untuk peer optional meski stdout tetap berisi path valid.
    output = String(err?.stdout || '');
    if (!output.trim()) {
      throw err;
    }
  }

  const destNodeModules = join(destBackendDir, 'node_modules');
  const rootReal = realpathSync(repoRoot);
  const paths = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((pkgPath) => {
      if (resolve(pkgPath) === resolve(repoRoot)) return false;
      const rel = relative(repoRoot, pkgPath);
      return rel.startsWith('node_modules/') || rel.startsWith('node_modules\\');
    });

  // Sort agar parent package disalin sebelum nested node_modules jika ada.
  paths.sort((a, b) => a.length - b.length);
  const uniquePaths = [...new Set(paths)];
  let copiedCount = 0;

  for (const srcPath of uniquePaths) {
    if (!existsSync(srcPath)) continue;
    const relFromRoot = relative(repoRoot, srcPath);
    const dstPath = join(destBackendDir, relFromRoot);

    // Pastikan kita tidak keluar dari destBackendDir.
    if (!resolve(dstPath).startsWith(resolve(destNodeModules))) continue;

    mkdirSync(dirname(dstPath), { recursive: true });
    // Salin isi package (mengikuti symlink bila ada) namun abaikan nested node_modules
    // karena setiap nested dependency akan disalin berdasarkan daftar parseable.
    const resolvedSrc = lstatSync(srcPath).isSymbolicLink() ? realpathSync(srcPath) : srcPath;
    if (!resolvedSrc.startsWith(rootReal)) continue;

    cpSync(resolvedSrc, dstPath, {
      recursive: true,
      dereference: true,
      filter: (itemPath) => {
        if (itemPath === resolvedSrc) return true;
        const innerRel = relative(resolvedSrc, itemPath);
        if (innerRel === 'node_modules' || innerRel.startsWith('node_modules/') || innerRel.startsWith('node_modules\\')) {
          return false;
        }
        return true;
      },
    });
    copiedCount += 1;
  }

  console.log(`[✓] Menyalin ${copiedCount} paket produksi backend (offline-safe) ke backend/node_modules`);
  return copiedCount > 0;
}

if (!skipBuild) {
  run('npm', ['run', 'build:collector'], repoRoot);
  run('npm', ['--prefix', 'web', 'run', 'build'], repoRoot, {
    NODE_ENV: 'production',
    WAC_ANDROID_BUNDLE: '1',
  });
}

const collectorDist = join(repoRoot, 'dist');
const webStandalone = join(repoRoot, 'web', '.next', 'standalone');
const webStatic = join(repoRoot, 'web', '.next', 'static');
const webPublic = join(repoRoot, 'web', 'public');
const bootstrapSrc = join(repoRoot, 'scripts', 'android-bootstrap.mjs');

if (!existsSync(join(collectorDist, 'index.js'))) {
  throw new Error(`Hasil build kolektor tidak ditemukan di ${collectorDist}/index.js`);
}
if (!existsSync(join(webStandalone, 'server.js'))) {
  throw new Error(
    `Hasil build standalone Next.js tidak ditemukan di ${webStandalone}/server.js. Jalankan dengan WAC_ANDROID_BUNDLE=1.`,
  );
}

rmSync(stageDir, { recursive: true, force: true });
mkdirSync(join(stageDir, 'backend'), { recursive: true });
mkdirSync(join(stageDir, 'web', '.next'), { recursive: true });
mkdirSync(join(stageDir, 'runtime'), { recursive: true });
mkdirSync(archiveAssetsDir, { recursive: true });

// 1. Backend kolektor Node.js (tanpa .env, data/, auth/, atau groups.config.json)
cpSync(collectorDist, join(stageDir, 'backend', 'dist'), { recursive: true });
cpSync(join(repoRoot, 'package.json'), join(stageDir, 'backend', 'package.json'));
if (existsSync(join(repoRoot, 'package-lock.json'))) {
  cpSync(join(repoRoot, 'package-lock.json'), join(stageDir, 'backend', 'package-lock.json'));
}
if (existsSync(join(repoRoot, 'patches'))) {
  cpSync(join(repoRoot, 'patches'), join(stageDir, 'backend', 'patches'), { recursive: true });
}

let includesBackendNodeModules = false;
if (!skipBackendDeps) {
  includesBackendNodeModules = stageBackendProdNodeModules(join(stageDir, 'backend'));
}

// 2. Frontend Next.js standalone + static assets + public assets
cpSync(webStandalone, join(stageDir, 'web'), { recursive: true });
if (existsSync(webStatic)) {
  cpSync(webStatic, join(stageDir, 'web', '.next', 'static'), { recursive: true });
}
if (existsSync(webPublic)) {
  cpSync(webPublic, join(stageDir, 'web', 'public'), { recursive: true });
}

// Pastikan tidak ada file rahasia yang tersalin ke stage bundle.
for (const forbidden of [
  join(stageDir, 'web', '.env'),
  join(stageDir, 'web', '.env.local'),
  join(stageDir, 'web', 'data'),
  join(stageDir, 'web', 'auth'),
  join(stageDir, 'backend', '.env'),
  join(stageDir, 'backend', 'data'),
  join(stageDir, 'backend', 'auth'),
]) {
  rmSync(forbidden, { recursive: true, force: true });
}

// 3. Daemon bootstrap, lisensi Apache-2.0 & metadata versi
cpSync(bootstrapSrc, join(stageDir, 'runtime', 'bootstrap.mjs'));
for (const legalFile of ['LICENSE', 'NOTICE']) {
  const srcLegal = join(repoRoot, legalFile);
  if (existsSync(srcLegal)) {
    cpSync(srcLegal, join(stageDir, legalFile));
  }
}
const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
const bundleVersion = `${pkg.version || '0.1.0'}-${Date.now()}`;
const manifest = {
  name: pkg.name || 'wacrew',
  version: bundleVersion,
  createdAt: new Date().toISOString(),
  includesBackendNodeModules,
  entrypoints: {
    daemon: 'runtime/bootstrap.mjs',
    collector: 'backend/dist/index.js',
    web: 'web/server.js',
  },
  ports: {
    panel: 3000,
    collector: 4310,
  },
};
writeFileSync(join(stageDir, 'bundle.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
writeFileSync(versionPath, `${bundleVersion}\n`, 'utf8');

// 4. Kemas ke ZIP (pakai `zip` CLI bila tersedia, atau fallback Python zipfile).
rmSync(zipPath, { force: true });
if (hasCommand('zip')) {
  run('zip', ['-r', '-q', zipPath, '.'], stageDir);
} else {
  run(
    'python3',
    [
      '-c',
      'import os,sys,zipfile\nsrc,dst=sys.argv[1],sys.argv[2]\nwith zipfile.ZipFile(dst,"w",zipfile.ZIP_DEFLATED) as z:\n for r,_,fs in os.walk(src):\n  for f in fs:\n   p=os.path.join(r,f)\n   z.write(p,os.path.relpath(p,src))',
      stageDir,
      zipPath,
    ],
    repoRoot,
  );
}

console.log(`\n[✓] Bundle Android siap di: ${zipPath}`);
console.log(`[✓] Versi bundle: ${bundleVersion} (backend node_modules: ${includesBackendNodeModules ? 'ya' : 'tidak'})`);
console.log('[!] File .env, data/, dan auth/ tidak disertakan demi keamanan.');
