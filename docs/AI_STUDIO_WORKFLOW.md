# Alur Kerja Google AI Studio ↔ GitHub (WA-CREW)

Dokumen ini menjelaskan cara memelihara kontinuitas pengembangan **WA-CREW** antar sesi maupun antar akun Google AI Studio menggunakan repository GitHub sebagai sumber kebenaran.

> **Catatan Kejujuran:** Workspace Google AI Studio tidak otomatis melakukan `git commit`, `git push`, atau sinkronisasi ke GitHub. Seluruh push dilakukan secara manual oleh pemilik proyek setelah mengunduh snapshot workspace.

---

## Tahap A — Import Repository ke Google AI Studio

1. Buka repository terbaru di GitHub: `https://github.com/itsmecuya/WACREW`.
2. Impor ke workspace Google AI Studio baru (pastikan tidak ada folder `src/`, `web/`, `android/`, `scripts/`, `docs/`, `patches/`, `LICENSE`, atau `NOTICE` yang terlewat).
3. Minta agen membaca file checkpoint terlebih dahulu sebelum mengubah kode:
   - `docs/PROJECT_HANDOFF.md`
   - `docs/ARCHITECTURE.md`
   - `docs/DEVELOPMENT_STATUS.md`
   - `docs/KNOWN_ISSUES.md`
   - `docs/TESTING.md`
   - `docs/ANDROID_READINESS.md`
   - `docs/AI_STUDIO_WORKFLOW.md`

---

## Tahap B — Development & Verifikasi di Web Preview

1. Pastikan instalasi dependensi lengkap:
   - `npm ci` (root, otomatis menerapkan `patches/baileys+7.0.2.patch`)
   - `npm --prefix web ci`
2. Kerjakan perubahan langsung pada file proyek (hindari refaktor/reformat massal yang tidak terkait).
3. Jalankan pemeriksaan wajib sebelum membuat checkpoint:
   - `npx tsc --noEmit`
   - `./web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit`
   - `npx biome check --diagnostic-level=error --formatter-enabled=false src/`
   - Test suite terfokus & isolasi `src/humano/fila.test.ts`
   - Verifikasi visual Web Preview (desktop `1440×900` & mobile `390×844`) serta console bebas error.
4. Perbarui ke-7 dokumen di `docs/` agar selalu mencerminkan kondisi kode aktual.

---

## Tahap C — Export Workspace & Push Manual (PowerShell)

1. Unduh keseluruhan workspace dari Google AI Studio dan ekstrak ke folder lokal repository Git (jangan menimpa `.git`!).
2. Pastikan file sensitif tidak ikut ter-stage (`.env`, `data/`, `auth/`, `*.jks`, `*.keystore`, `.playwright-cli/`).
3. Jalankan di PowerShell:

```powershell
# Masuk ke folder repository lokal Anda
cd C:\path\ke\WACREW

# Periksa file yang berubah dan pastikan tidak ada file rahasia
git status

# Tambahkan perubahan yang sudah diperiksa
git add .

# Buat commit checkpoint yang jelas
git commit -m "chore(wacrew): glass lagoon redesign, android jni fix, security guards & docs"

# Kirim ke GitHub
git push origin main
```

---

## Tahap D — Pindah ke Akun Google AI Studio Baru

1. Impor ulang commit terbaru dari GitHub.
2. Minta agen memverifikasi struktur aktual dan membaca ke-7 dokumen `docs/`.
3. Jangan menganggap riwayat chat lama otomatis terbawa — kode sumber dan `docs/` adalah satu-satunya sumber kebenaran.

---

## Checklist Kesiapan Export

- [ ] `LICENSE` dan `NOTICE` (Apache-2.0) utuh.
- [ ] Tidak ada `.env`, API key, token, `creds.json`, atau keystore yang tersimpan di kode.
- [ ] File sementara pengujian (`.playwright-cli/`, `.aistudio/`, `/tmp/*`) tidak ikut ter-push.
- [ ] Ke-7 dokumen di `docs/` sudah sinkron dengan kondisi terakhir.
- [ ] TypeScript root & web, Biome rules, dan test suite terfokus lulus.
- [ ] Hasil Web Preview sudah dicek pada desktop dan mobile.
- [ ] Setelah push manual ke `main`, periksa tab **Actions → CI Verification (Web & Backend)** untuk verifikasi otomatis di GitHub (tanpa signing Android).
