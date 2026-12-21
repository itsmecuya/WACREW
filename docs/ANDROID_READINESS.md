# Kesiapan Rilis Android WA-CREW

Dokumen ini mengonsolidasikan status teknis build Android **WA-CREW** menjadi daftar periksa fase akhir (*final phase*). **Jangan meminta secret signing atau menjalankan build rilis APK selama fase Web Preview masih aktif.**

## 1. Perbaikan Arsitektur Penting (Audit Runtime Node.js)

Pada audit sebelumnya ditemukan bahwa `RuntimeBridge.kt`, `LocalServerService.kt`, dan `android/app/build.gradle.kts` memperlakukan `libnode.so` sebagai executable CLI yang dijalankan lewat `ProcessBuilder`. **Di Android (`nodejs-mobile`), `libnode.so` adalah shared library (`.so`), bukan binary CLI.**

Kondisi sekarang sudah diperbaiki secara jujur dan tegas:
- `RuntimeBridge.kt` kini membedakan:
  1. `NATIVE_DIR_EXECUTABLE` — executable PIE standalone terpisah (`libnode_bin.so` atau `node`).
  2. `EMBEDDED_LIBNODE_JNI` — shared library `libnode.so` yang **hanya** dimuat via jembatan JNI (`NodeJniBridge.kt` + `src/main/cpp/node_bridge.cpp`).
  3. `EMBEDDED_LIBNODE_UNLINKED` — jika `libnode.so` ada tanpa bridge JNI, aplikasi melaporkan error jelas alih-alih memanggil `ProcessBuilder` yang pasti gagal.
  4. `TERMUX_FALLBACK` — opsional bagi pengguna lanjutan.
  5. `NONE` — mode klien WiFi/LAN.
- `android/app/build.gradle.kts` memperketat `-PrequireEmbeddedNode=true`: build standalone **gagal (fail-closed)** kecuali tersedia **(a)** executable PIE `libnode_bin.so`, **atau** **(b)** `libnode.so` + headers `include/node/node.h` untuk jembatan JNI CMake (termasuk saat `WACREW_LIBNODE_ARM64_PATH` diset). `externalNativeBuild { cmake }` kini ditautkan secara kondisional saat kedua prasyarat JNI tersedia (atau `-PbuildJniStub=true`).
- `android/app/src/main/cpp/node_bridge.cpp` menambahkan guard atomic single-shot (`g_node_started`) agar `node::Start()` tidak dipanggil dua kali dalam satu proses, serta pemeriksaan pointer null/alokasi memori.
- `android/app/proguard-rules.pro` menjaga simbol `NodeJniBridge` agar aman bila R8/minification diaktifkan.
- `scripts/android-bootstrap.mjs` kini menolak flag `--in-process` secara eksplisit (exit code `78`) karena `child_process.spawn(process.execPath)` tidak dapat berjalan di dalam `libnode.so` in-process.
- `LocalServerService.kt` melacak `jniThread` untuk mencegah start ganda, menyuntikkan environment variable privat via `Os.setenv(...)` sebelum memanggil JNI, memperbarui WakeLock saat health loop aktif, dan melepaskannya bersih pada `ACTION_STOP` / `onDestroy`.
- `BootReceiver.kt` menambahkan pengaman jeda 30 detik agar siaran boot berulang tidak memicu startup loop.
- `scripts/package-android-bundle.mjs` kini ikut menyertakan file lisensi `LICENSE` dan `NOTICE` (Apache-2.0) ke dalam arsip bundel.

## 2. Status Komponen Android

| Komponen | Lokasi | Status |
| --- | --- | --- |
| Bundle Android (`scripts/package-android-bundle.mjs`) | `scripts/` | **STATICALLY VERIFIED** — mengemas backend + standalone Next.js + `LICENSE`/`NOTICE` tanpa `.env`/`data/`/`auth/` |
| Kotlin Host App + JNI Scaffold + ProGuard | `android/app/src/main/java/id/wacrew/app/`, `android/app/src/main/cpp/`, `proguard-rules.pro` | **IMPLEMENTED / STATICALLY VERIFIED / NOT COMPILED HERE** (sandbox tanpa Android SDK 35 / NDK / JDK 17) |
| Android Keystore AES-256-GCM (`SecureConfigStore.kt`) | `android/.../SecureConfigStore.kt` | **IMPLEMENTED / DEVICE TEST PENDING** (fail-closed) |
| Diagnostics Log Redaction (`DiagnosticsLogBuffer.kt`) | `android/.../DiagnosticsLogBuffer.kt` | **IMPLEMENTED / DEVICE TEST PENDING** |
| Foreground Service & Boot Receiver | `LocalServerService.kt`, `BootReceiver.kt` | **IMPLEMENTED / STATICALLY VERIFIED / DEVICE TEST PENDING** |
| Embedded Node.js ARM64 (`libnode.so` + `node.h` / `libnode_bin.so`) | `android/third_party/libnode/` | **BLOCKED** — artefak native belum ada di repository |
| Media Native (`ffmpeg` / `ffprobe`) | Opsional | **EXTERNAL** — tanpa `ffmpeg`, gelombang audio aman return `null` & kompresi video memberi pesan jelas lintas-platform |
| Transkripsi Audio | Cloud STT (OpenRouter) | `mlx_whisper` (macOS) tidak kompatibel di Android; default Android/Linux memakai **OpenRouter STT** |
| CI Push/PR & Release Workflow | `.github/workflows/ci.yml`, `.github/workflows/android-release.yml` | **STATICALLY VERIFIED** — `ci.yml` aktif di `push`/`PR`; `android-release.yml` tetap **FINAL PHASE ONLY** (tag `v*` / manual) |

## 3. Daftar Periksa Fase Akhir (Saat Pemilik Proyek Siap Build APK)

1. **Pilih salah satu jalur runtime Node.js Android:**
   - **Jalur A (Direkomendasikan — JNI `nodejs-mobile`):** letakkan `libnode.so` per-ABI (`arm64-v8a`) **dan** headers `include/node/node.h` di `android/third_party/libnode/`, hubungkan `externalNativeBuild` CMake di Gradle, dan ubah bootstrap ke pemuatan in-process (tanpa `child_process.spawn`).
   - **Jalur B (Executable PIE Terpisah):** sediakan binary PIE `libnode_bin.so` yang telah diverifikasi dependensi dinamisnya di `android/third_party/libnode/arm64-v8a/libnode_bin.so`.
2. **Siapkan GitHub Secrets signing Android** (`Settings → Secrets and variables → Actions`):
   - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
3. **(Opsional)** Sertakan binary `ffmpeg` Android ARM64 jika konversi PTT Opus dan thumbnail video offline diperlukan.
4. **Jalankan workflow** `Actions → Android Release Build → Run workflow`, unduh APK/AAB, lalu pasang di perangkat fisik Android ARM64.
5. **Uji perangkat fisik wajib (`DEVICE TEST PENDING`):**
   - Pairing WhatsApp (QR & kode pairing 8 karakter).
   - Persistensi sesi terenkripsi setelah aplikasi ditutup/dibuka ulang.
   - Foreground service, WakeLock, dan `BootReceiver` saat layar mati / restart perangkat.
   - Android Keystore (`SecureConfigStore`) dan penyamaran log (`DiagnosticsLogBuffer`).
   - Pairing LAN dari perangkat lain di WiFi sama via `/lan-pair` dan revokasi instan.
