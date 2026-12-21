#!/usr/bin/env sh
set -eu

export TRANSCRIBE_BACKEND="${TRANSCRIBE_BACKEND:-openrouter}"
export WAC_WHISPER_LANG="${WAC_WHISPER_LANG:-id}"
export WAC_CONTROL_PORT="${WAC_CONTROL_PORT:-4310}"
export HOST="${HOST:-0.0.0.0}"
export PORT="${PORT:-3000}"

LOCK_ACTIVE=0
cleanup() {
  if [ "$LOCK_ACTIVE" -eq 1 ] && command -v termux-wake-unlock >/dev/null 2>&1; then
    termux-wake-unlock || true
  fi
}
trap cleanup INT TERM EXIT

if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock || true
  LOCK_ACTIVE=1
  echo "[✓] termux-wake-lock aktif (mencegah Android mematikan server di latar belakang)."
fi

echo "=== Menjalankan WACrew Server Lokal di Android ==="
echo "  Panel Web   : http://127.0.0.1:${PORT}"
echo "  WiFi / LAN  : http://<IP-HP-ANDA>:${PORT} (lihat QR di Pengaturan -> Android & PWA)"
echo "  Kredensial  : http://127.0.0.1:${PORT}/config#kredensial"
echo "  Kolektor API: http://127.0.0.1:${WAC_CONTROL_PORT}/health"
echo ""
echo "Catatan: matikan optimasi baterai Android untuk Termux agar server stabil."
echo "Tekan Ctrl+C untuk berhenti."
echo ""

# Jalankan kolektor WhatsApp + panel web (tanpa layanan mlx_whisper khusus Mac).
exec npx concurrently --kill-others \
  -n collector,web \
  -c cyan,green \
  "npm run collector" \
  "npm --prefix web run dev"
