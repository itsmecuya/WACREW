# Status Pengembangan WA-CREW

Dokumen ini memetakan inventaris fitur utama **WA-CREW** (gabungan fitur upstream `sumioshi/wacrew` dan transformasi Android-first lokal) beserta status faktual pasca-checkpoint `3db70a250fc33e6bf11cb3563250de8500addff6`.

## Legenda Status
- **WEB VERIFIED** — berjalan di kode & telah diverifikasi di Web Preview.
- **PASS** — terverifikasi melalui unit test / pemeriksaan statis / curl.
- **IMPLEMENTED** — selesai di kode, belum dikompilasi di toolchain target.
- **STATICALLY VERIFIED** — diperiksa secara statis (sintaks/kontrak/logika).
- **COMPILE VERIFIED** — berhasil dikompilasi penuh pada toolchain target.
- **DEVICE TEST PENDING** — menunggu perangkat Android fisik untuk validasi akhir.
- **BLOCKED** — terhambat artefak eksternal (mis. binary native Android).
- **NOT TESTED** — belum diuji langsung pada kondisi produksi.

## 1. Fitur Inti Upstream & Panel Web

| Area / Fitur | Lokasi Utama | Status | Catatan |
| --- | --- | --- | --- |
| Hari Ini (Dashboard Ringkasan) | `web/app/(painel)/page.tsx`, `_hoje/` | **WEB VERIFIED** | Redesign **Glass Lagoon** (gelap default), HTTP `200` |
| Kotak Masuk & Percakapan (`Inbox`, `/g/[slug]`) | `web/app/(painel)/inbox/`, `g/[slug]/` | **WEB VERIFIED** | HTTP `200`, UI mengikuti token Glass Lagoon |
| Klien & Kontrak (`/clientes`) | `web/app/(painel)/clientes/` | **WEB VERIFIED** | HTTP `200`, unit test Bahasa Indonesia lolos |
| Kantor Virtual (`/escritorio`) | `web/app/(painel)/escritorio/` | **PASS** | Menggunakan HTML Canvas lokal (tanpa dependensi native `canvas`) |
| Jadwal (`/agenda`) | `web/app/(painel)/agenda/` | **WEB VERIFIED** | HTTP `200`, unit test `agenda-semana.test.ts` lolos |
| Statistik & Metrik (`/dashboard`) | `web/app/(painel)/dashboard/` | **WEB VERIFIED** | HTTP `200`, unit test `graficos.test.ts` & `painel.test.ts` lolos |
| Pengaturan (`/config`) | `web/app/(painel)/config/` | **WEB VERIFIED** | Mode **Sederhana / Lanjutan**, status jujur `LAN siap` tanpa terpotong |
| Panduan & Onboarding (`/panduan`) | `web/app/(painel)/panduan/` | **WEB VERIFIED** | Checklist 5 langkah, pencarian FAQ `"pairing"` terverifikasi |
| Pairing Perangkat LAN (`/lan-pair`) | `web/app/lan-pair/` | **WEB VERIFIED** | PIN 6 digit sekali pakai, validasi `6 digit` & pencegahan open redirect |
| Login & Tema (`/login`) | `web/app/login/` | **WEB VERIFIED** | **Glass Lagoon** gelap default + mode terang **Lagoon Mist** |
| Bahasa (ID / EN / PT) | `web/lib/i18n.tsx` | **PASS** | Default Bahasa Indonesia |

## 2. Backend, WhatsApp, Keamanan & Media

| Area / Fitur | Lokasi Utama | Status | Catatan |
| --- | --- | --- | --- |
| WhatsApp Gateway (Baileys 7 + patch) | `src/whatsapp/`, `patches/baileys+7.0.2.patch` | **COMPILE VERIFIED / DEVICE TEST PENDING** | `npm run build:collector` PASS; patch tetap utuh |
| Kontrol Lifecycle WA (`connect`, `disconnect`, `pairing-code`, SSE) | `src/control/server.ts`, `web/app/api/whatsapp/*` | **PASS** | Unit test `src/control/` & `guardOwnerOrLan` lolos |
| Anti-flood & Antrean Manusiawi | `src/app/anti-flood.ts`, `src/humano/` | **PASS** | `fila.test.ts` lolos **15/15** terisolasi |
| Keamanan API Rute Kritis | `web/lib/api-guard.ts`, `web/proxy.ts` | **PASS** | Defense-in-depth aktif pada `/api/send`, `/api/send-media`, `/api/send-media-json`, `/api/settings` |
| Keamanan Dependensi Web (`mammoth`) | `web/package.json` | **PASS** | Diperbarui `1.12.0` → `1.13.1` (**0 kerentanan prod web**) |
| Transkripsi Audio (OpenRouter / Whisper) | `web/lib/transcribe.ts` | **PASS (Web) / NOT TESTED (Android)** | Default `openrouter` di Android/Linux; `mlx_whisper` khusus macOS |
| Media Audio/Video (`ffmpeg` / `ffprobe`) | `src/whatsapp/ondas.ts`, `src/whatsapp/gateway.ts`, `web/lib/assistir-video.ts` | **STATICALLY VERIFIED / NOT TESTED (Android)** | `ondas` aman return `null`; `assistir-video.ts` kini memberi pesan jelas lintas-platform bila `ffmpeg`/`yt-dlp` belum tersedia |

## 3. CI/CD & Kebersihan Repository

| Area | Lokasi | Status | Catatan |
| --- | --- | --- | --- |
| Pembersihan `.aistudio/artifacts/` | `.aistudio/artifacts/`, `.gitignore` | **PASS** | 62 screenshot sementara dihapus; `.aistudio/` & `.playwright-cli/` diabaikan git |
| CI Push & PR Verification | `.github/workflows/ci.yml` | **IMPLEMENTED / STATICALLY VERIFIED** | Berjalan pada `push` ke `main` & `pull_request` (tanpa signing/secrets) |
| Android Release Workflow | `.github/workflows/android-release.yml` | **STATICALLY VERIFIED (FINAL PHASE)** | Hanya dipicu tag `v*` / `workflow_dispatch`; bug `tsc` web, `chmod +x` pada `.so`, & cek `node.h` diperbaiki |

## 4. Lapisan Android Host (`android/`)

| Area / Fitur | Lokasi Utama | Status | Catatan |
| --- | --- | --- | --- |
| Host WebView & Menu Pengaturan | `MainActivity.kt` | **IMPLEMENTED / DEVICE TEST PENDING** | Belum dikompilasi (sandbox tanpa Android SDK 35) |
| Runtime Detection, JNI Bridge & CMake | `RuntimeBridge.kt`, `NodeJniBridge.kt`, `src/main/cpp/`, `build.gradle.kts` | **IMPLEMENTED / STATICALLY VERIFIED / DEVICE TEST PENDING** | Conditional `externalNativeBuild`, guard single-shot `g_node_started`, cek null/memori, ProGuard keep rule |
| Foreground Service, Env JNI & WakeLock | `LocalServerService.kt` | **IMPLEMENTED / STATICALLY VERIFIED / DEVICE TEST PENDING** | Pelacakan `jniThread`, injeksi `Os.setenv(...)` in-process, WakeLock renewal & pelepasan bersih |
| Boot Auto-Start + Throttle Guard | `BootReceiver.kt` | **IMPLEMENTED / DEVICE TEST PENDING** | Jeda minimum 30 detik mencegah startup loop |
| Android Keystore AES-256-GCM | `SecureConfigStore.kt` | **IMPLEMENTED / DEVICE TEST PENDING** | Fail-closed (tidak menimpa kunci lama jika dekripsi gagal) |
| Bundle Packager & Extractor | `scripts/package-android-bundle.mjs`, `ServerBundleExtractor.kt` | **STATICALLY VERIFIED / DEVICE TEST PENDING** | Zip-Slip guard & penyertaan `LICENSE`/`NOTICE` Apache-2.0 |
| Bootstrap Guard (`--in-process`) | `scripts/android-bootstrap.mjs` | **PASS** | Exit code `78` terverifikasi bila mode in-process dipanggil |
| Binary `libnode.so` + `include/node/node.h` / `libnode_bin.so` | `android/third_party/libnode/` | **BLOCKED** | Artefak native ARM64 eksternal belum tersedia di repository |
