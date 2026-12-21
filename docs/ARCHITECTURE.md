# Arsitektur WA-CREW (Android Host + LAN Clients)

Dokumen ini menjelaskan arsitektur aktual WA-CREW berdasarkan kode sumber di repository.

## 1. Gambaran Umum

WA-CREW dirancang agar dapat berjalan secara mandiri sebagai **Host** di perangkat lokal (atau perangkat Android pada fase APK) dan diakses dengan aman oleh **LAN Clients** (laptop, tablet, atau ponsel lain dalam jaringan WiFi yang sama).

```
┌──────────────────────────────────────────────────────────┐
│                 Perangkat Utama (Host)                   │
│                                                          │
│  ┌────────────────────┐      ┌────────────────────────┐  │
│  │  Panel Next.js 16  │◄────►│  Kolektor Baileys 7    │  │
│  │  (Port 3000)       │ HTTP │  Control Server        │  │
│  │  • proxy.ts        │ SSE  │  127.0.0.1 (lokal)     │  │
│  │  • api-guard.ts    │      │  • encrypted-auth      │  │
│  │  • /lan-pair       │      │  • single-flight conn  │  │
│  │  • /panduan        │      │  • human delivery q    │  │
│  └─────────┬──────────┘      └────────────────────────┘  │
│            │                                             │
│  ┌─────────▼──────────────────────────────────────────┐  │
│  │  Penyimpanan Lokal (gitignored: data/, auth/)      │  │
│  │  • Kredensial API terenkripsi (Android Keystore)   │  │
│  │  • Sesi WhatsApp terenkripsi AES-256-GCM           │  │
│  └────────────────────────────────────────────────────┘  │
└────────────▲─────────────────────────────────────────────┘
             │ WiFi / LAN (wajib pairing PIN 6 digit)
┌────────────┴──────────────┐
│  LAN Client (Laptop/Tab)  │
│  Cookie perangkat LAN     │
│  (dapat dicabut kapan saja)│
└───────────────────────────┘
```

## 2. Komponen Utama

| Lapisan | Lokasi | Tanggung Jawab |
| --- | --- | --- |
| Backend Kolektor | `src/index.ts`, `src/whatsapp/`, `src/core/`, `src/storage/` | Koneksi WhatsApp via Baileys 7 (`patches/baileys+7.0.2.patch`), penyimpanan pesan/status, pengiriman manusiawi (`src/humano/`), enkripsi sesi AES-256-GCM (`src/whatsapp/encrypted-auth-state.ts`). |
| Control Server Lokal | `src/control/server.ts` | Hanya mendengarkan di `127.0.0.1`. Mengekspos `/whatsapp/{status,events,connect,disconnect,reconnect,logout,pairing-code}` dan memvalidasi direktori media yang diizinkan. |
| Web Frontend & Proxy API | `web/app/`, `web/lib/`, `web/proxy.ts` | Dashboard Next.js 16 standalone, Mode Sederhana/Lanjutan (`web/lib/ux-mode.tsx`), Onboarding & Pusat Bantuan (`/panduan`), pairing LAN (`/lan-pair`), proxy API ke kolektor lokal. |
| Native Android Host | `android/app/src/main/java/id/wacrew/app/`, `android/app/src/main/cpp/` | `LocalServerService.kt` (foreground service, `jniThread` guard, `Os.setenv`), `NodeJniBridge.kt` + `node_bridge.cpp` (guard single-shot `g_node_started`), `SecureConfigStore.kt` (Android Keystore fail-closed), `DiagnosticsLogBuffer.kt` (redaksi rahasia), `RuntimeBridge.kt`, `ServerBundleExtractor.kt`, `BootReceiver.kt`, `MainActivity.kt`. |
| Packaging & CI | `scripts/package-android-bundle.mjs`, `scripts/android-bootstrap.mjs`, `.github/workflows/ci.yml`, `.github/workflows/android-release.yml` | Pengemasan bundel produksi (beserta `LICENSE`/`NOTICE`), CI verifikasi otomatis pada `push`/`pull_request` tanpa signing, dan pipeline rilis APK/AAB pada tag `v*` / manual. |

## 3. Model Keamanan Berlapis

1. **Loopback vs. LAN (`web/lib/lan-auth.ts`, `web/proxy.ts`):**
   - Hostname dan IP dievaluasi aman (`stripHostPort`, `isPrivateLanAddress`, `isLoopbackRequest`, `isPrivateLanRequest`).
   - Saat `PANEL_USER`/`PANEL_PASS` belum diset, akses loopback tetap bekerja untuk pemilik perangkat utama, sedangkan akses dari IP LAN privat atau saat `requirePairing` aktif wajib melalui `/lan-pair` (HTTP `401` untuk API, redirect ke `/lan-pair` untuk halaman).
2. **Guard API Terpusat (`web/lib/api-guard.ts`):**
   - `guardOwnerOrLan()` melindungi endpoint sensitif (`/api/whatsapp/*`, `/api/lan/pairing`, `/api/config/*`, `/api/send`, `/api/send-media`, `/api/send-media-json`, `/api/settings`) dengan verifikasi origin CSRF, validasi `application/json` bila relevan, serta batas hak operator pada mutasi dan kredensial.
3. **Klasifikasi Rute Eksplisit (`web/lib/classificacao-rotas.ts`):**
   - Setiap `page.tsx` dan `route.ts` wajib diklasifikasikan (`dono`, `atendimento`, atau `publico`). Test `web/lib/classificacao-rotas.test.ts` mencegah rute baru terbuka tanpa sengaja.
4. **Enkripsi & Redaksi Log:**
   - Sesi WhatsApp dienkripsi AES-256-GCM; Android Keystore bersifat *fail-closed* (tidak membuat kunci baru jika kunci lama gagal didekripsi).
   - `DiagnosticsLogBuffer.kt` menyamarkan bearer token, assignment `key/token/secret/password/cookie`, dan pola API key umum.
