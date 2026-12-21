# Panduan & Hasil Pengujian WA-CREW

Dokumen ini mencatat perintah verifikasi standar dan status pengujian faktual terakhir pasca-checkpoint `3db70a250fc33e6bf11cb3563250de8500addff6`.

## 1. Perintah Verifikasi

```bash
# TypeScript root & web (wajib pakai binary lokal web)
npx tsc --noEmit
./web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit

# Biome rule check pada backend (tanpa reformat massal)
npx biome check --diagnostic-level=error --formatter-enabled=false src/

# Validasi sintaks & penjaga --in-process bootstrap Android
node --check scripts/android-bootstrap.mjs
node --check scripts/package-android-bundle.mjs
node scripts/android-bootstrap.mjs --in-process   # diharapkan exit code 78

# Build kolektor backend & production build frontend web
npm run build:collector
NODE_ENV=production npm --prefix web run build

# Focused Vitest regression suite + isolasi fila.test.ts
npx vitest run \
  src/config/ src/control/ src/storage/ \
  web/lib/lan-auth.test.ts web/lib/kredensial-crypto.test.ts \
  web/lib/classificacao-rotas.test.ts web/lib/rotas-publicas.test.ts \
  web/lib/assistir-video.test.ts web/lib/agenda-semana.test.ts \
  web/lib/caixa-de-entrada.test.ts web/lib/caixa.test.ts \
  web/lib/clientes-tabela.test.ts web/lib/clientes.test.ts \
  web/lib/formatar-data.test.ts web/lib/graficos.test.ts \
  web/lib/hoje.test.ts web/lib/painel.test.ts --reporter=dot
npx vitest run src/humano/fila.test.ts --reporter=dot
```

## 2. Matriks Hasil Terakhir

| Pengujian | Status | Hasil Aktual |
| --- | --- | --- |
| Root TypeScript (`npx tsc --noEmit`) | **PASS** | 0 error |
| Web TypeScript (`web/tsconfig.json`) | **PASS** | 0 error |
| Biome lint rules (`src/`, formatter off) | **PASS** | 100 file, 0 error |
| Build kolektor (`npm run build:collector`) | **PASS** | Exit 0 (`dist/` bersih) |
| Production build web (`NODE_ENV=production npm --prefix web run build`) | **PASS** | Exit 0 (termasuk `mammoth@1.13.1`, `/api/send-media-json`, `assistir-video.ts`) |
| Audit keamanan dependensi prod (`web/`) | **PASS** | **0 kerentanan** setelah upgrade `mammoth` `1.12.0` → `1.13.1` |
| Audit keamanan dependensi prod (root) | **MITIGATED / NOT TESTED** | 9 temuan transitif (`baileys` 7 + `link-preview-js` v4); tidak di-downgrade agar `patches/baileys+7.0.2.patch` tetap utuh |
| Sintaks & guard `scripts/android-bootstrap.mjs --in-process` | **PASS** | Sintaks valid; exit code `78` |
| Vitest regresi (`src/config`, `src/control`, `src/storage`, keamanan, rute, media, 9 UI ID) | **PASS** | 27/27 file, 321/321 test lolos |
| `src/humano/fila.test.ts` (isolated) | **PASS** | 1/1 file, 15/15 test lolos (**Total: 28/28 file, 336/336 PASS**) |
| Verifikasi `curl` rute Web Preview | **PASS** | `/`, `/config`, `/panduan`, `/lan-pair`, `/login`, `/inbox`, `/clientes`, `/agenda`, `/dashboard` → `200` |
| Verifikasi `curl` penjaga keamanan API LAN | **PASS** | `GET /api/settings` loopback → `200`; spoofed LAN `Host: 192.168.1.50:3000` pada `GET/POST /api/settings`, `POST /api/send`, `POST /api/send-media`, `POST /api/send-media-json` → `401`; cross-origin pada `POST /api/send` & `POST /api/send-media-json` → `400`; non-JSON `POST /api/settings` → `415` |
| Web Preview Browser (`playwright-cli`) | **WEB VERIFIED** | Desktop `1440×900` & Mobile `390×844` **Glass Lagoon** + **Lagoon Mist**; cek fungsional terbaru memvalidasi label `Android & LAN` / `LAN siap`, pencarian FAQ `pairing`, dan pesan validasi `6 digit` di `/lan-pair`; **0 error/warning konsol** |
| Validasi YAML workflow GitHub Actions | **NOT TESTED (PyYAML tidak tersedia di sandbox)** | Ditinjau manual pada `.github/workflows/ci.yml` dan `.github/workflows/android-release.yml` |
| Kompilasi Kotlin/C++ Android & Build APK/AAB | **DEVICE TEST PENDING** | Sandbox tidak memiliki Android SDK 35 / NDK / CMake / JDK 17 |
| `libnode.so` + `include/node/node.h` ARM64 (atau PIE `libnode_bin.so`) | **BLOCKED** | Binary & header belum tersedia di repository |

## 3. Catatan Penting

- Label status yang dipakai secara konsisten: `PASS`, `FAIL`, `BLOCKED`, `NOT TESTED`, `WEB VERIFIED`, `IMPLEMENTED`, `STATICALLY VERIFIED`, `COMPILE VERIFIED`, `DEVICE TEST PENDING`.
- Container shell memakai `NODE_ENV=development` secara bawaan; selalu awali build web dengan `NODE_ENV=production`.
- Artefak sementara `.playwright-cli/` dan 62 screenshot di `.aistudio/artifacts/` sudah dibersihkan dan masuk `.gitignore`.
- `LICENSE`, `NOTICE`, dan `patches/baileys+7.0.2.patch` tetap utuh.
