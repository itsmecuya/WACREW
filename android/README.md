# WACrew Android Wrapper & Gradle Build Guide

This folder contains the Android WebView wrapper project (`id.wacrew.app`) with a foreground background daemon (`LocalServerService`), versioned bundle extraction (`ServerBundleExtractor`), and optional boot auto-start (`BootReceiver`).

> **Note:** Building the final `.apk` binary requires a local computer with **Android Studio** (or the Android SDK 35 command-line tools) and **JDK 17**. It cannot be compiled inside a Web/Node-only cloud sandbox.

## How the Bundle Works

When `wacrew.bundleServer=true` (default in `android/gradle.properties`), the Gradle `buildAndroidBundle` task runs:

```bash
node scripts/package-android-bundle.mjs --out android/app/build/generated/wacrew-assets
```

That script:
1. Builds the Node.js collector backend (`npm run build:collector` → `dist/`).
2. Builds the Next.js frontend with `WAC_ANDROID_BUNDLE=1` (`output: "standalone"` → `web/.next/standalone` + `.next/static` + `public/`).
3. Stages pruned offline-safe **production backend `node_modules`** (`baileys`, `pino`, `zod`, `@elevenlabs/elevenlabs-js`, `link-preview-js`, etc., including `patch-package` modifications) into `backend/node_modules/`.
4. Stages `runtime/bootstrap.mjs`, `backend/`, `web/`, and `bundle.json` (explicitly excluding `.env`, `data/`, and `auth/` so local secrets are never packed into the APK).
5. Produces `wacrew-bundle.zip` and `wacrew-bundle.version`, packaged into APK `assets/` with `noCompress`.

At runtime on the phone, `LocalServerService`:
- Extracts `wacrew-bundle.zip` atomically into app-private `filesDir/wacrew-server` whenever the bundle version changes, while preserving `filesDir/data/` and `filesDir/auth/`.
- Looks for a Node.js binary in this order:
  1. `nativeLibraryDir/libnode.so` (embedded standalone runtime from `android/third_party/libnode/<abi>/libnode.so` or `WACREW_LIBNODE_ARM64_PATH`)
  2. `nativeLibraryDir/node`
  3. `/data/data/com.termux/files/usr/bin/node` (fallback Termux runtime)
- Sets `LD_LIBRARY_PATH` to `nativeLibraryDir` and `NODE_PATH` to `filesDir/wacrew-server/backend/node_modules`.
- Launches `node runtime/bootstrap.mjs`, which starts both the Next.js panel (`PORT=3000`, `HOST=0.0.0.0`) and collector (`WAC_CONTROL_PORT=4310`) with app-private `WAC_DATA_DIR`, `WAC_AUTH_DIR`, and `WAC_GROUPS_CONFIG`.
- Keeps a foreground notification (with **Restart** / **Stop** actions), applies restart backoff (up to 5 retries), polls `:3000/` and `:4310/health`, and broadcasts readiness to `MainActivity` so the WebView auto-loads once ready.

### Zero-Termux Standalone APK Mode (`stageEmbeddedNode`)

Because `wacrew-bundle.zip` now already includes the compiled backend, pruned production `node_modules`, and Next.js standalone frontend, the **only** external binary required for a 100% Termux-free standalone APK is an Android-compiled Node.js executable (`libnode.so`, e.g. from `nodejs-mobile`):

1. Place `libnode.so` inside:
   - `android/third_party/libnode/arm64-v8a/libnode.so` *(recommended for modern Android phones)*
   - *(optional)* `android/third_party/libnode/armeabi-v7a/libnode.so` or `x86_64/libnode.so`
   *(Alternatively, set `WACREW_LIBNODE_ARM64_PATH=/path/to/libnode.so`.)*
2. Run Gradle with `-PrequireEmbeddedNode=true` to guarantee the runtime is embedded:
   ```bash
   cd android
   gradle assembleDebug -PbundleServer=true -PrequireEmbeddedNode=true
   ```
3. All API keys and tokens are then entered directly inside the app under **Pengaturan → API & Token (`/config#kredensial`)** — no terminal, Termux, or VPS required.

## Prerequisites

- **JDK 17**
- **Android SDK 35** (`compileSdk = 35`, `minSdk = 26`, `targetSdk = 35`)
- **Node.js 20+** and installed repo dependencies (`npm install && npm --prefix web install`)
- **Gradle 8.9+** (or open `/android` in Android Studio, which supplies Gradle automatically)

## Build Commands

### 1. Pre-build the bundle manually (optional)

```bash
npm run android:bundle
```

This creates `android/app/build/generated/wacrew-assets/assets/wacrew-bundle.zip` and `wacrew-bundle.version`.

### 2. Build bundled Debug APK (runs `buildAndroidBundle` automatically)

```bash
cd android
gradle assembleDebug -PbundleServer=true
```

*(If you generated a Gradle wrapper via Android Studio, use `./gradlew` instead of `gradle`.)*

To reuse an already-built `dist/` and `web/.next/standalone` without re-running `tsc`/`next build`:

```bash
gradle assembleDebug -PbundleServer=true -PskipBundleBuild=true
```

If `node` is not on Gradle's `PATH`, specify it with `-PnodeBin=/path/to/node` or `NODE_BIN=/path/to/node`.

### 3. Build thin WebView Debug APK (Termux / WiFi LAN client mode)

If you run the server in Termux (`sh scripts/android-start.sh`) or on a PC on the same WiFi/LAN:

```bash
cd android
gradle assembleDebug -PbundleServer=false
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

### 4. Build a signed Release APK

Provide keystore settings via environment variables (never commit keystores or passwords):

```bash
export WACREW_KEYSTORE_PATH=/path/to/wacrew-release.jks
export WACREW_KEYSTORE_PASS=your-store-password
export WACREW_KEY_ALIAS=wacrew
export WACREW_KEY_PASS=your-key-password

cd android
gradle assembleRelease -PbundleServer=true
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

## Gradle Properties (`android/gradle.properties`)

| Property | Default | Override Flag | Purpose |
| --- | --- | --- | --- |
| `wacrew.bundleServer` | `true` | `-PbundleServer=false` | Include `wacrew-bundle.zip` in APK assets |
| `wacrew.panelPort` | `3000` | `-Pwacrew.panelPort=3000` | Next.js panel port |
| `wacrew.collectorPort` | `4310` | `-Pwacrew.collectorPort=4310` | Collector control/health port |
| `wacrew.defaultServerUrl` | `http://127.0.0.1:3000` | `-Pwacrew.defaultServerUrl=...` | Initial WebView URL |

## Device Setup & In-App Configuration

1. Install the APK on your Android device (Android 8.0 / API 26+).
2. Allow **Notifications** so the foreground daemon notification stays visible.
3. Disable battery optimization for **WACrew** (and **Termux**, if using Termux mode) so Android does not kill the background service.
4. Open the gear button (top-right) inside the app to:
   - Change the server URL (e.g., `http://127.0.0.1:3000` or your WiFi/LAN IP such as `http://192.168.1.10:3000`).
   - Restart the local daemon service.
   - Toggle **Auto-start on boot**.
5. Configure all API keys and tokens directly inside the web panel under **`/config#kredensial`** (stored locally in `data/.credentials.json`, never bundled into the APK).

## Build Otomatis via GitHub Actions (Release APK + Keystore Secrets)

Workflow siap pakai tersedia di `.github/workflows/android-release.yml` (**Android Release Build**). Workflow ini otomatis memasang JDK 17, Node.js 22, Android SDK 35, Gradle 8.10.2, `npm ci` (backend + patches), `npm --prefix web ci` (frontend), membangun bundel penuh `wacrew-bundle.zip`, menandatangani APK memakai keystore dari **GitHub Secrets**, memverifikasi tanda tangan dengan `apksigner`, lalu mengunggah APK + `.sha256` ke **Artifacts** dan **GitHub Releases**.

### 1. Ubah file keystore `.jks` ke Base64

Jalankan di komputer lokal Anda:

- **macOS / Linux:** `base64 -w 0 wacrew-release.jks` *(atau di macOS: `base64 -i wacrew-release.jks | tr -d '\n'`)*
- **Windows (PowerShell):** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("wacrew-release.jks")) | Set-Clipboard`

### 2. Isi Secrets di GitHub

Buka repo GitHub Anda → **Settings → Secrets and variables → Actions → New repository secret**, lalu tambahkan:

| Nama Secret | Wajib? | Isi |
| --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Wajib (`release`) | Hasil Base64 dari file `.jks` / `.keystore` Anda |
| `ANDROID_KEYSTORE_PASSWORD` | Wajib (`release`) | Password keystore |
| `ANDROID_KEY_ALIAS` | Wajib (`release`) | Alias key di dalam keystore |
| `ANDROID_KEY_PASSWORD` | Wajib (`release`) | Password alias key |
| `WACREW_LIBNODE_ARM64_URL` | Opsional | URL unduhan langsung `libnode.so` ARM64 (jika tidak ditaruh di `android/third_party/libnode/arm64-v8a/libnode.so`) |

### 3. Jalankan Workflow

- **Manual:** Tab **Actions → Android Release Build → Run workflow** (pilih `release`, aktifkan `bundle_server`, `require_signing`, dan `create_github_release`).
- **Otomatis:** Push git tag berawalan `v*` (contoh: `git tag v1.0.0 && git push origin v1.0.0`).
- File keystore hanya didekode sementara di `runner.temp` selama proses build dan selalu dihapus kembali pada langkah cleanup.

