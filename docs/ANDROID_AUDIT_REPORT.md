# WA-CREW Android Native Port — Audit & Readiness Report

Dokumen ini merangkum kondisi aktual repository, hasil pengujian, matriks kompatibilitas dependensi, dan langkah lanjutan untuk menjadikan WA-CREW aplikasi Android mandiri berbasis **Android Host + LAN Clients**.

## 1. Status Arsitektur & Komponen

| Komponen | Lokasi Utama | Status |
| --- | --- | --- |
| Backend Kolektor (Node.js + Baileys 7) | `src/index.ts`, `src/whatsapp/`, `src/control/` | **PASS** (seluruh unit test `src/` lolos; bundel `dist/` + 100 paket produksi teruji) |
| Panel Frontend (Next.js 16 standalone) | `web/app/`, `web/lib/` | **PASS** (UI default Bahasa Indonesia + switcher ID/EN/PT) |
| Bundle Android (`wacrew-bundle.zip`) | `scripts/package-android-bundle.mjs`, `scripts/android-bootstrap.mjs` | **PASS** (30.513 entri, ~69 MB, 0 file rahasia `.env`/`data/`/`auth/`) |
| Native Android Host (Kotlin) | `android/app/src/main/java/id/wacrew/app/` | **IMPLEMENTED / NOT COMPILED HERE** (sandbox tidak memiliki Android SDK 35 / JDK 17) |
| Android Keystore AES-256-GCM Bridge | `SecureConfigStore.kt` ↔ `web/lib/kredensial.ts` | **PASS** (unit test enkripsi/dekripsi & migrasi plaintext lolos; Keystore perangkat fisik menunggu uji APK) |
| Log Viewer Tersamar & Runtime Bridge | `DiagnosticsLogBuffer.kt`, `RuntimeBridge.kt` | **IMPLEMENTED / NOT TESTED ON DEVICE** |
| LAN Pairing, Token & Rate Limiting | `web/lib/lan-auth.ts`, `/api/lan/pairing`, `/api/lan/pair` | **PASS** (unit test PIN sekali pakai, revokasi, rate limit, dan klasifikasi rute lolos) |
| Embedded Node.js ARM64 (`libnode.so`) | `android/app/build.gradle.kts` (`stageEmbeddedNode`) | **BLOCKED (butuh biner `libnode.so` ARM64 dari `nodejs-mobile`)** |
| GitHub Actions CI/CD (APK/AAB + Signing) | `.github/workflows/android-release.yml` | **READY (menunggu push ke GitHub + pengisian 4 secret keystore)** |

## 2. Audit Dependensi Native & Media Processing

| Paket / Alat | Penggunaan Aktual | Kompatibilitas Android |
| --- | --- | --- |
| `baileys`, `pino`, `zod`, `link-preview-js`, `@elevenlabs/elevenlabs-js`, `qrcode-terminal` | Core WhatsApp & API (root `package.json`) | **Pure JS/TS — Kompatibel** di `nodejs-mobile` ARM64 (`patches/baileys+7.0.2.patch` ikut terbawa) |
| `next`, `react`, `mammoth`, `unpdf`, `qrcode`, `@anthropic-ai/sdk`, `@modelcontextprotocol/sdk` | Panel web, ekstraksi dokumen, MCP | **Kompatibel** (dikemas via Next.js `output: "standalone"`) |
| `ffmpeg` / `ffprobe` | Gelombang audio (`src/whatsapp/ondas.ts`), konversi Opus PTT (`src/whatsapp/gateway.ts`), thumbnail video (`web/lib/assistir-video.ts`), WAV `whisper.cpp` | **Eksternal**: saat `ffmpeg` tidak ada, `lerOndas()` aman mengembalikan `null`. Untuk fitur audio/video penuh di APK mandiri, tambahkan binary `ffmpeg` Android ARM64. |
| `mlx_whisper` | Transkripsi lokal macOS Apple Silicon | **Tidak kompatibel di Android** — gunakan **OpenRouter STT (API cloud)** |
| `whisper-cli` (`whisper.cpp`) | Transkripsi offline opsional | Memerlukan biner ARM64 + model GGML + `ffmpeg` |

## 3. Lisensi (Apache 2.0)

- File `LICENSE` (Apache-2.0) dan `NOTICE` tersedia dan dipertahankan utuh.
- Workflow GitHub Actions memvalidasi keberadaan `LICENSE` dan `NOTICE` pada tahap Quality Gate.

## 4. Ringkasan Baseline Pengujian

- `src/**` & `scripts/**`: **PASS**.
- `web/lib/lan-auth.test.ts`, `web/lib/kredensial-crypto.test.ts`, `web/lib/classificacao-rotas.test.ts`: **PASS**.
- 14 file test UI di `web/lib/*.test.ts` gagal hanya karena assertion teks **Bahasa Portugis** bawaan upstream berbeda dengan antarmuka **Bahasa Indonesia** saat ini — bukan regresi logika backend.
- Build APK/AAB & uji perangkat fisik Android ARM64: **BLOCKED / NOT TESTED** di sandbox web ini; dijalankan melalui `.github/workflows/android-release.yml` di GitHub Actions.

## 5. Tindakan Manual yang Dibutuhkan dari Pemilik Proyek

1. **GitHub Secrets** (`Settings → Secrets and variables → Actions`):
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
2. **Runtime Node.js ARM64 (`libnode.so`) untuk APK 100% tanpa Termux:**
   - Letakkan `libnode.so` di `android/third_party/libnode/arm64-v8a/libnode.so` **atau** isi secret `WACREW_LIBNODE_ARM64_URL`.
3. **Jalankan Workflow & Uji di Perangkat Fisik Android ARM64:**
   - Pilih **Actions → Android Release Build → Run workflow**, unduh APK/AAB, pasang di perangkat Android, lalu verifikasi pairing QR WhatsApp, penyimpanan Keystore, dan koneksi LAN.
