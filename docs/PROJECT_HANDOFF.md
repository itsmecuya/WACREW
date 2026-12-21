# WA-CREW — Project Handoff & Continuity Checkpoint

Dokumen ini adalah checkpoint resmi untuk melanjutkan pengembangan **WA-CREW** lintas akun atau sesi Google AI Studio tanpa memulai dari nol. **Kode sumber di repository selalu menjadi sumber kebenaran utama.**

---

## 1. Status Ringkas

| Aspek | Nilai / Status |
| --- | --- |
| Repository sumber | `https://github.com/itsmecuya/WACREW` |
| Referensi upstream | `https://github.com/sumioshi/wacrew` |
| Baseline commit impor | `a7da72f1e3220eee3e9cb8eecef3545ae43f9bc0` (1.126 file, 258 direktori) |
| Lisensi | Apache-2.0 (`LICENSE` & `NOTICE` dipertahankan utuh) |
| Target fase saat ini | **Web Preview Verification & Hardening** (Google AI Studio) |
| Prioritas build Android APK/AAB | **FINAL PHASE ONLY** |

---

## 2. Visi Produk

WA-CREW adalah aplikasi otomatisasi WhatsApp mandiri berorientasi Android (*Install → Buka aplikasi → Hubungkan WhatsApp → Atur fitur → Aktifkan bot → Gunakan*) tanpa mewajibkan pengguna memahami VPS, Termux, SSH, atau terminal.

- **Perangkat utama (Android Host):** menjalankan engine WhatsApp Baileys 7 + panel lokal pada `127.0.0.1` dengan kunci API & sesi terenkripsi.
- **Perangkat pendamping (LAN Clients):** laptop/tablet di jaringan WiFi yang sama terhubung ke dashboard melalui pairing PIN 6 digit sekali pakai dengan cookie perangkat & revokasi instan.

---

## 3. Arsitektur Aktual

Detail arsitektur lengkap tersedia di `docs/ARCHITECTURE.md`.

- **Backend Kolektor (`src/`):** Node.js + TypeScript + Baileys 7 (`patches/baileys+7.0.2.patch`), kontrol internal pada `127.0.0.1` (`src/control/server.ts`) dengan endpoint `/whatsapp/{status,events,connect,disconnect,reconnect,logout,pairing-code}`.
- **Panel Frontend (`web/`):** Next.js 16 (App Router, `output: "standalone"`), bahasa default Bahasa Indonesia (switcher ID/EN/PT).
- **Keamanan LAN & API (`web/proxy.ts`, `web/lib/lan-auth.ts`, `web/lib/api-guard.ts`):** loopback diizinkan saat `PANEL_USER`/`PANEL_PASS` belum diset; akses dari IP LAN privat atau saat `requirePairing` aktif wajib menggunakan cookie perangkat hasil pairing `/lan-pair`; mutasi & kredensial memeriksa CSRF origin, JSON, dan hak operator.
- **Host Android (`android/`):** Kotlin native (`BootReceiver`, `DiagnosticsLogBuffer`, `LocalServerService`, `MainActivity`, `RuntimeBridge`, `SecureConfigStore`, `ServerBundleExtractor`) + workflow `.github/workflows/android-release.yml`.

---

## 4. Audit Terhadap Klaim Historis

| Area | Status Audit Aktual |
| --- | --- |
| Loopback security (`web/lib/lan-auth.ts`, `lan-auth.test.ts`) | **PASS** — diperluas dengan deteksi RFC1918 & `isLoopbackRequest`/`isPrivateLanRequest` anti-spoofing (5/5 test PASS). |
| WhatsApp pairing & encrypted auth (`src/whatsapp/`, `src/control/server.ts`, `ConexaoCard.tsx`) | **PASS (Web/Backend)** — tersedia di kode; `ConexaoCard.tsx` berada di `web/app/(painel)/config/ConexaoCard.tsx`. |
| Hardening Android Keystore & log redaction (`SecureConfigStore.kt`, `DiagnosticsLogBuffer.kt`) | **IMPLEMENTED / DEVICE TEST PENDING** — fail-closed (tidak menimpa kunci lama jika dekripsi gagal) & penyamaran token/API key aktif. |
| Android release workflow (`.github/workflows/android-release.yml`) | **READY (FINAL PHASE)** — tidak dijalankan selama fase Web Preview. |
| Binary `android/third_party/libnode/arm64-v8a/libnode.so` | **BLOCKED** — file belum tersedia di repository (butuh binary `nodejs-mobile` ARM64 atau secret URL saat fase build Android). |
| `docs/PROJECT_HANDOFF.md` | **DONE** — dibuat pada sesi ini. |

---

## 5. Pekerjaan yang Selesai pada Sesi Ini

### A. Keamanan LAN & API
- Menutup celah akses tanpa autentikasi dari IP LAN privat saat `PANEL_USER`/`PANEL_PASS` belum dikonfigurasi.
- Menambahkan helper `stripHostPort`, `isPrivateLanAddress`, `isLoopbackRequest`, dan `isPrivateLanRequest` di `web/lib/lan-auth.ts` serta unit test baru di `web/lib/lan-auth.test.ts`.
- Membuat guard terpusat `web/lib/api-guard.ts` (`guardOwnerOrLan`) dan menerapkannya ke rute:
  - `web/app/api/whatsapp/{action,status,events}/route.ts`
  - `web/app/api/lan/pairing/route.ts`
  - `web/app/api/config/{kredensial,jaringan,kesiapan}/route.ts`
- Memperkuat `web/app/api/lan/pair/route.ts` (cek origin CSRF, JSON, `x-real-ip` fallback, `secure` cookie mengikuti `x-forwarded-proto`).
- Memperbarui `web/proxy.ts` agar mengalihkan navigasi LAN tanpa pairing ke `/lan-pair` dan membalas `401` JSON untuk panggilan API.
- Membuat halaman pairing LAN `web/app/lan-pair/page.tsx` dan `web/app/lan-pair/LanPairForm.tsx` (PIN 6 digit, nama perangkat, pencegahan open redirect, pesan validasi).
- Verifikasi live via `curl`: loopback `/api/lan/pairing` → `200`, spoofed `Host: 192.168.1.50:3000` ke `/api/lan/pairing` → `401`, ke `/config` → `401`.

### B. Kualitas Kode & Lint
- Memperbaiki 4 error non-formatting Biome di `src/` tanpa memformat massal file yang tidak terkait:
  - `src/humano/latencia.test.ts` & `src/humano/plano.test.ts` (`noAssignInExpressions`)
  - `src/app/anti-flood.ts` & `src/app/radar-core.test.ts` (`organizeImports`)
- Hasil `biome check --diagnostic-level=error --formatter-enabled=false src/` → **0 error**.

### C. Desain UX Ramah Pemula (Mode Sederhana & Mode Lanjutan)
- Membuat `web/lib/ux-mode.tsx` (`UxModeProvider`, `useUxMode`, tersimpan di `localStorage["wacrew:ux-mode"]`, default `"simple"`).
- Membungkus aplikasi di `web/app/layout.tsx` dengan `UxModeProvider`.
- Menandai bagian lanjutan di `web/app/(painel)/config/secoes.ts` (`sincronizacao`, `radar`, `time`, `apps`, `android`) dan menyederhanakan label `"Android & PWA"` → `"Android & LAN"`.
- Memperbarui `web/app/(painel)/config/ConfigView.tsx` & `NavSecoes.tsx` dengan toggle `Sederhana` / `Lanjutan`, tautan `/panduan`, auto-switch saat membuka hash lanjutan (`/config#android`), dan lebar sidebar desktop `248px` agar label tidak terpotong.
- Menghubungkan kontrol nyata toggle `requirePairing` di `web/app/(painel)/config/AndroidCard.tsx` ke `POST /api/lan/pairing`.

### D. Onboarding Interaktif & Pusat Bantuan (`/panduan`)
- Membuat `web/app/(painel)/panduan/page.tsx` dan `web/app/(painel)/panduan/PanduanView.tsx`:
  - Checklist kesiapan live dari `/api/config/kesiapan`
  - 5 langkah interaktif (opsi lewati langkah opsional, tersimpan di `localStorage["wacrew:onboarding-done-v1"]`)
  - FAQ akordeon dengan pencarian real-time
  - Ringkasan status lingkungan berjalan (jujur membedakan Web Preview vs Android device testing)
- Menambahkan ikon `"info"` di `web/app/components/ui/Icone.tsx` dan tautan `/panduan` di `MenuConta.tsx` & `QuickSetupBanner.tsx`.
- Merapikan responsivitas mobile 390px pada kartu onboarding `/panduan` dan placeholder PIN `000000` di `/lan-pair`.

### E. Penyelarasan Klasifikasi Rute & Unit Test UI
- Mendaftarkan `(painel)/panduan/page.tsx` (`dono`) dan `lan-pair/page.tsx` (`publico`) di `web/lib/classificacao-rotas.ts` serta menambahkan asersi `/lan-pair` dan `/lan-pairx` di `web/lib/rotas-publicas.test.ts`.
- Menyelaraskan 56 asersi teks lama Bahasa Portugis ke kontrak Bahasa Indonesia aktual pada 9 file test:
  - `web/lib/agenda-semana.test.ts`
  - `web/lib/caixa-de-entrada.test.ts`
  - `web/lib/caixa.test.ts`
  - `web/lib/clientes-tabela.test.ts`
  - `web/lib/clientes.test.ts`
  - `web/lib/formatar-data.test.ts`
  - `web/lib/graficos.test.ts`
  - `web/lib/hoje.test.ts`
  - `web/lib/painel.test.ts`

---

## 6. File yang Dibuat / Diubah

**Dibuat:**
- `web/lib/api-guard.ts`
- `web/lib/ux-mode.tsx`
- `web/app/lan-pair/page.tsx`
- `web/app/lan-pair/LanPairForm.tsx`
- `web/app/(painel)/panduan/page.tsx`
- `web/app/(painel)/panduan/PanduanView.tsx`
- `docs/PROJECT_HANDOFF.md`
- `docs/ARCHITECTURE.md`
- `docs/TESTING.md`
- `docs/ANDROID_READINESS.md`

**Diubah:**
- `web/lib/lan-auth.ts`, `web/lib/lan-auth.test.ts`
- `web/proxy.ts`
- `web/lib/classificacao-rotas.ts`, `web/lib/rotas-publicas.test.ts`
- `web/app/api/whatsapp/{action,status,events}/route.ts`
- `web/app/api/lan/{pairing,pair}/route.ts`
- `web/app/api/config/{kredensial,jaringan,kesiapan}/route.ts`
- `web/app/layout.tsx`
- `web/app/components/ui/Icone.tsx`, `web/app/components/MenuConta.tsx`, `web/app/components/QuickSetupBanner.tsx`
- `web/app/(painel)/config/{secoes.ts,NavSecoes.tsx,ConfigView.tsx,AndroidCard.tsx}`
- `src/humano/latencia.test.ts`, `src/humano/plano.test.ts`, `src/app/anti-flood.ts`, `src/app/radar-core.test.ts`
- 9 file `web/lib/*.test.ts` yang disebutkan di Bagian 5E

---

## 7. Ringkasan Hasil Pengujian Terverifikasi

Detail perintah dan log ada di `docs/TESTING.md`.

| Pemeriksaan | Status | Catatan |
| --- | --- | --- |
| Root TypeScript (`tsc --noEmit`) | **PASS** | 0 error |
| Web TypeScript (`./web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit`) | **PASS** | 0 error (catatan: jangan andalkan `npm --prefix web exec tsc`) |
| Biome lint rules (`src/`, formatter off) | **PASS** | 0 error |
| `compile_applet` & `lint_applet` | **PASS** | Build & lint sukses |
| 9 file UI test (`web/lib/*.test.ts`, 221 test) | **PASS** | Setelah fix `R$1.800` / `R$1.234,50` di `caixa.test.ts` |
| `classificacao-rotas`, `rotas-publicas`, `lan-auth` | **PASS** | Semua rute & matcher terdaftar dan teruji |
| `src/humano/fila.test.ts` | **PASS (isolated 15/15)** | Terkadang *flake* timer saat paralel beban CPU tinggi |
| Browser Web Preview (`playwright-cli`) | **WEB VERIFIED** | `/`, `/panduan` (desktop + 390px), `/config` (Sederhana + Lanjutan), `/lan-pair` — 0 console error/warning |
| LAN Guard spoofed Host (`curl`) | **PASS** | loopback `200`, LAN `401` (API & halaman) |
| Build APK/AAB Android & Keystore perangkat fisik | **DEVICE TEST PENDING** | Dikerjakan pada fase akhir |
| Embedded Node.js ARM64 (`libnode.so`) | **BLOCKED** | Binary ARM64 belum tersedia di repo |

---

## 8. Risiko, Blocker & Catatan Jujur

1. **BLOCKED (Android):** `android/third_party/libnode/arm64-v8a/libnode.so` belum tersedia sehingga APK mandiri belum dapat dirakit di sandbox maupun CI tanpa mengunggah binary atau mengisi `WACREW_LIBNODE_ARM64_URL`.
2. **DEVICE TEST PENDING:** Hardware Android Keystore, `LocalServerService` foreground service, `BootReceiver`, bridge JNI, dan FFmpeg ARM64 belum diuji di perangkat fisik.
3. **Flake test paralel:** `src/humano/fila.test.ts` sensitif terhadap beban CPU ketika dijalankan paralel dengan seluruh suite Vitest; stabil 15/15 saat dijalankan terisolasi.
4. **Locale `id-ID` pada formatter tanggal/mata uang:** `Intl.DateTimeFormat('id-ID')` memakai pemisah titik (`15.40`, `22.30`) dan `Intl.NumberFormat('id-ID', { currency: 'BRL' })` menghasilkan `R$1.800` tanpa spasi. Ini konsisten dengan implementasi `web/lib/`.
5. **Kredensial & rahasia:** Tidak ada API key, keystore, `.env`, atau `creds.json` di kode sumber yang di-commit. Jangan meminta secret signing Android sebelum fase build APK.

---

## 9. Pengaturan Lingkungan Web Preview & Build

- `npm ci` di root (menerapkan `patches/baileys+7.0.2.patch`) dan `npm --prefix web ci`.
- Selalu jalankan Web TypeScript check dengan:
  `./web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit`
- Data runtime (`data/`, `auth/`) berada di `.gitignore`.

---

## 10. Status Kebersihan Repository

- Apache-2.0 `LICENSE` dan `NOTICE` tidak diubah.
- Tidak ada `.env`, `.jks`, `.keystore`, atau rahasia lain yang ditambahkan.
- Tidak ada refaktor atau reformat massal terhadap file upstream di luar cakupan tugas.

---

## 11. Pembaruan Checkpoint Sesi Lanjutan (Master Audit, Glass Lagoon & JNI Fix)

- **Redesign Visual — Glass Layered ("Glass Lagoon"):**
  - Flagship gelap default (`#050c14` obsidian/navy dengan gradien atmosfer teal/cyan lembut, kartu kaca buram `backdrop-filter: blur(18px)` dan batas hairline halus, aksen cyan/teal `#22d3ee` terkendali pada aksi utama/aktif).
  - Mode terang opsional (**Lagoon Mist**, `data-theme="light"`) tetap terjaga rapi via tombol tema dan token CSS semantik.
  - Diterapkan konsisten pada `globals.css`, `layout.tsx`, `ThemeToggle.tsx`, `Trilho.tsx`, `Card.tsx`, `Button.tsx`, `CabecalhoPagina.tsx`, `Input.tsx`, `Select.tsx`, `Faixa.tsx`, `LinkBotao.tsx`, `ConfigView.tsx`, `NavSecoes.tsx`, `QuickSetupBanner.tsx`, `/lan-pair`, dan `/login`.
  - Menambahkan token semantik yang sebelumnya hilang (`--color-canvas`, `--color-ok-soft`, `--color-ok-line`, `--color-danger-soft`, `--color-danger-line`) sehingga tampilan alert dan halaman `/lan-pair` akurat.
- **Perbaikan Kritis Arsitektur Android Embedded Node.js:**
  - Menghentikan pemanggilan `ProcessBuilder` langsung terhadap shared library `libnode.so`.
  - Menambahkan `NodeJniBridge.kt` + scaffold C++ (`android/app/src/main/cpp/{CMakeLists.txt,node_bridge.cpp}`).
  - Memperbarui `RuntimeBridge.kt`, `LocalServerService.kt` (routing JNI vs executable + WakeLock renewal/release), `BootReceiver.kt` (throttle 30 detik), `android/app/build.gradle.kts` (gate `-PrequireEmbeddedNode=true` fail-closed), dan `scripts/android-bootstrap.mjs` (menolak `--in-process` secara eksplisit).
- **Hardening Keamanan Rute API (Defense-in-Depth):**
  - Menambahkan `guardOwnerOrLan` tingkat rute (dengan cek CSRF origin, JSON bila relevan, dan peran operator) pada `web/app/api/send/route.ts`, `web/app/api/send-media/route.ts`, dan `web/app/api/settings/route.ts`.
  - Melakukan audit dependensi read-only (`npm audit --omit=dev`) dan mencatat temuan transitif di `docs/KNOWN_ISSUES.md` tanpa memodifikasi `patches/baileys+7.0.2.patch`.
- **Dokumentasi Kontinuitas Lengkap (7 Dokumen):**
  - Dibuat: `docs/DEVELOPMENT_STATUS.md`, `docs/KNOWN_ISSUES.md`, `docs/AI_STUDIO_WORKFLOW.md`.
  - Diperbarui: `docs/PROJECT_HANDOFF.md`, `docs/ANDROID_READINESS.md`, `docs/TESTING.md`.

---

## 12. Prioritas Berikutnya

1. (Opsional Web Preview) Perluasan sentuhan Glass Lagoon ke sub-komponen visual minor di `/escritorio` atau modal lanjutan bila diperlukan.
2. (Opsional Keamanan & Test) Tinjau pembaruan dependensi transitif (`mammoth`, `link-preview-js`, `cheerio`) secara bertahap dan stabilkan timer `src/humano/fila.test.ts`.
3. (Fase Akhir — Android Release) Pilih jalur runtime standalone (`libnode.so` + `node.h` JNI in-process atau executable PIE `libnode_bin.so`), siapkan binary opsional `ffmpeg` ARM64, atur signing secrets di GitHub Actions, jalankan `.github/workflows/android-release.yml`, lalu uji perangkat fisik.

---

## 13. Protokol Melanjutkan di Akun AI Studio Baru

1. Import repository terbaru dari GitHub.
2. Baca ke-7 dokumen: `docs/PROJECT_HANDOFF.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT_STATUS.md`, `docs/KNOWN_ISSUES.md`, `docs/TESTING.md`, `docs/ANDROID_READINESS.md`, dan `docs/AI_STUDIO_WORKFLOW.md`.
3. Periksa perubahan kode aktual (jangan mengandalkan ingatan atau ringkasan lama saja).
4. Jalankan pemeriksaan baseline (`tsc`, test terfokus, Web Preview) sebelum mengubah kode.
5. Lanjutkan dari item di Bagian 12 tanpa mengubah lisensi atau merusak alur yang sudah terverifikasi.

---

## 14. Pembaruan Checkpoint Lanjutan (Pasca-`3db70a250fc33e6bf11cb3563250de8500addff6`)

- **Kebersihan Repository (Artifacts Hygiene):**
  - Mengaudit dan menghapus **62 file screenshot sementara PNG** di `.aistudio/artifacts/` (0 dokumentasi, 0 source code, 0 rahasia).
  - Memperbarui `.gitignore` dengan aturan `.aistudio/`, `.playwright-cli/`, dan `android/app/src/main/jniLibs/*/libnode_bin.so`.
- **GitHub Actions CI & Release Workflow:**
  - Penyebab tidak adanya workflow run `push` pada `3db70a2`: `.github/workflows/android-release.yml` hanya dipicu oleh tag `v*` atau `workflow_dispatch`, sementara `docker.yml` hanya menyasar build container.
  - Menambahkan workflow ringan `.github/workflows/ci.yml` (`push` ke `main` & `pull_request`) tanpa signing/secrets untuk menjalankan cek lisensi, TypeScript root/web, Biome `src/`, guard bootstrap Android, 14 suite Vitest terfokus, dan production build web.
  - Memperbaiki `.github/workflows/android-release.yml`: mengganti perintah `tsc` web ke binary lokal, menambah cek rute publik & bootstrap Android, menghapus `chmod +x` pada shared library `libnode.so`, dan menambah peringatan header `include/node/node.h`.
- **Hardening Android JNI, Gradle, ProGuard & Bundle:**
  - `android/app/build.gradle.kts`: menautkan `externalNativeBuild { cmake }` secara kondisional ketika `libnode.so` + `include/node/node.h` tersedia (atau `-PbuildJniStub=true`), serta memastikan `-PrequireEmbeddedNode=true` tetap memvalidasi header meskipun `WACREW_LIBNODE_ARM64_PATH` diisi.
  - `android/app/src/main/cpp/node_bridge.cpp`: menambahkan penjaga atomic single-shot (`g_node_started`) agar `node::Start()` tidak terpanggil ganda serta validasi null/alokasi memori.
  - `android/app/src/main/java/id/wacrew/app/LocalServerService.kt`: melacak `jniThread` agar tidak terjadi start ganda pada `ACTION_START` berulang, menyuntikkan environment variable privat via `Os.setenv(...)` sebelum memanggil JNI, dan menampilkan pesan spesifik untuk kode keluar `78`.
  - `android/app/proguard-rules.pro`: menjaga simbol `NodeJniBridge` agar tidak dihapus R8/ProGuard.
  - `scripts/package-android-bundle.mjs`: menyertakan `LICENSE` & `NOTICE` (Apache-2.0) ke dalam bundel Android.
- **Keamanan Dependensi & API:**
  - Memperbarui `mammoth` di `web/` (`^1.12.0` → `^1.13.1`); hasil `npm --prefix web audit --omit=dev` kini **0 kerentanan**.
  - Mempertahankan `baileys` 7 + `patches/baileys+7.0.2.patch` dan `link-preview-js` v4 (tidak di-downgrade otomatis).
  - Menambahkan defense-in-depth `guardOwnerOrLan` (CSRF + operator) pada `web/app/api/send-media-json/route.ts`.
- **Media Android & Bahasa Error:**
  - Memperbaiki pesan error lintas-platform/Android pada `web/lib/assistir-video.ts` saat `yt-dlp` atau `ffmpeg` tidak tersedia (tidak lagi mengarahkan ke perintah macOS `brew`).
- **Verifikasi Terbaru:**
  - TypeScript root & web: **PASS** (0 error) · Biome `src/`: **PASS** (100 file, 0 error).
  - `npm run build:collector` & `NODE_ENV=production npm --prefix web run build`: **PASS**.
  - `scripts/android-bootstrap.mjs --in-process`: **PASS** (exit `78`).
  - Vitest regresi (27 file + `fila.test.ts` terisolasi): **28/28 file, 336/336 PASS**.
  - Pemeriksaan live `curl`: 9 rute `200`, seluruh uji penjaga API LAN/CSRF/JSON lulus (`200/401/400/415`), termasuk `/api/send-media-json`.
  - Pemeriksaan interaktif browser (`playwright-cli`): label `Android & LAN` / `LAN siap`, pencarian FAQ `pairing`, dan alert validasi PIN `6 digit` di `/lan-pair` bekerja; **0 error/warning konsol**.
- **Catatan Kejujuran:** Seluruh perubahan hanya ada di workspace ini (tidak ada commit/push ke GitHub). Build APK/AAB, kompilasi Kotlin/C++, `libnode.so` ARM64, dan uji perangkat fisik tetap **BLOCKED / DEVICE TEST PENDING**.

