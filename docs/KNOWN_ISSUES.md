# Masalah Diketahui & Batasan Jujur (WA-CREW)

Daftar ini mencatat seluruh bug terbuka, keterbatasan lingkungan, dependensi eksternal, dan pekerjaan fase akhir yang masih tersisa pasca-checkpoint `3db70a250fc33e6bf11cb3563250de8500addff6`.

## 1. Blocker Fase Akhir (Android Standalone)

| ID | Tingkat | Area | Deskripsi & Dampak | Rencana Penyelesaian |
| --- | --- | --- | --- | --- |
| KI-01 | **BLOCKED** | `android/third_party/libnode/` | Shared library `libnode.so` (`nodejs-mobile` ARM64) beserta headers `include/node/node.h` (atau executable PIE `libnode_bin.so`) belum ada di repository. | Sediakan artefak saat fase build Android final, lalu jalankan build dengan `-PrequireEmbeddedNode=true`. |
| KI-02 | **ARCHITECTURAL** | `scripts/android-bootstrap.mjs` | Script multi-proses memanggil `child_process.spawn(process.execPath)`, yang **tidak didukung** di mode JNI `libnode.so` in-process (kini ditolak eksplisit dengan kode `78` dan ditangani jelas oleh `LocalServerService.kt`). | Gunakan executable PIE terpisah (`libnode_bin.so`) atau refactor bootstrap agar memuat kolektor + panel Next.js secara in-process pada mode JNI. |
| KI-03 | **NOT COMPILED** | `android/` (Kotlin & C++) | Sandbox Google AI Studio tidak memiliki Android SDK 35, NDK/CMake, maupun JDK 17 sehingga file `.kt`/`.cpp`/Gradle belum dikompilasi di sini. | Verifikasi kompilasi di Android Studio lokal atau runner CI GitHub Actions pada fase rilis akhir. |

## 2. Catatan Media & Dependensi

| ID | Tingkat | Area | Deskripsi & Dampak | Status |
| --- | --- | --- | --- | --- |
| KI-04 | Medium | `ffmpeg` / `ffprobe` | Digunakan untuk konversi PTT Opus (`src/whatsapp/gateway.ts`), gelombang audio (`src/whatsapp/ondas.ts`), dan kompresi video > 18 MB (`web/lib/assistir-video.ts`). Tanpa `ffmpeg`, gelombang audio aman mengembalikan `null` dan kompresi video kini memberi pesan jelas lintas-platform; konversi PTT/video offline penuh membutuhkan binary ARM64 opsional di Android. | Mitigated / External |
| KI-05 | Info | `mlx_whisper` | Backend transkripsi lokal khusus macOS Apple Silicon, tidak kompatibel di Android/Linux. | Default Android/Linux memakai **OpenRouter STT** (`web/lib/transcribe.ts`). |
| KI-06 | Medium | Audit Dependensi Root (`npm audit --omit=dev`) | 9 peringatan transitif root tersisa karena `baileys` 7 + `patches/baileys+7.0.2.patch` dan `link-preview-js@^4.0.4` (saran `npm audit fix` mengusulkan downgrade mayor berbahaya ke `baileys@6.0.4` dan `link-preview-js@2.1.15`). **Catatan:** peringatan HIGH `mammoth` di `web/` **sudah diselesaikan** (`1.12.0` → `1.13.1`, kini 0 kerentanan prod di `web/`). | Mitigated (web bersih; root ditahan demi kompatibilitas patch Baileys) |

## 3. Catatan CI/CD, Pengujian & Tooling

| ID | Tingkat | Area | Deskripsi & Solusi |
| --- | --- | --- | --- |
| KI-07 | Info | CI `push` pada `3db70a2` | `.github/workflows/android-release.yml` memang hanya dipicu tag `v*` / `workflow_dispatch`. Workflow baru `.github/workflows/ci.yml` telah ditambahkan agar setiap `push` ke `main` & `pull_request` otomatis menjalankan typecheck, lint, test, dan build web tanpa signing/secrets. |
| KI-08 | Low | `src/humano/fila.test.ts` | Tes berbasis *fake timers* dapat gagal 1–3 asersi saat Vitest dijalankan paralel di CPU penuh, namun **lolos 15/15** ketika dijalankan terisolasi. |
| KI-09 | Tooling | `web` TypeScript check | Jangan mengandalkan `npm --prefix web exec tsc`; selalu gunakan `./web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit`. |
| KI-10 | Locale | Format `id-ID` | `Intl.DateTimeFormat('id-ID')` memakai titik untuk jam (`15.40`) dan `Intl.NumberFormat('id-ID', { currency: 'BRL' })` menghasilkan `R$1.800` tanpa spasi. Seluruh test UI telah diselaraskan. |
| KI-11 | Hardware | `DEVICE TEST PENDING` | Android Keystore hardware, `LocalServerService` (jalur JNI & executable), `BootReceiver`, serta pairing LAN dari ponsel/laptop fisik belum diuji di perangkat nyata. |
