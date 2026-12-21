#!/usr/bin/env sh
set -eu

echo "=== Persiapan WACrew untuk Server Lokal Android (Termux) ==="

for cmd in node npm ffmpeg; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[!] Perintah '$cmd' belum ditemukan."
    echo "    Di Termux jalankan dulu: pkg update && pkg install -y nodejs-lts ffmpeg git termux-api"
    exit 1
  fi
done

echo "[1/4] Node.js terdeteksi: $(node -v)"
echo "[2/4] Memasang dependensi root (kolektor WhatsApp)..."
npm install --no-audit --no-fund

echo "[3/4] Memasang dependensi panel web..."
npm --prefix web install --no-audit --no-fund

if [ ! -f .env ]; then
  echo "[4/4] Membuat .env default ramah Android..."
  cat <<'EOF' > .env
# Pengaturan default untuk Android (Termux)
# Semua API key & token bisa diisi langsung lewat aplikasi: Pengaturan -> API & Token
TRANSCRIBE_BACKEND=openrouter
WAC_WHISPER_LANG=id
WAC_CONTROL_PORT=4310
PORT=3000
EOF
else
  echo "[4/4] File .env sudah ada, tidak ditimpa."
fi

mkdir -p data auth

echo ""
echo "Selesai! Jalankan server lokal dengan:"
echo "  sh scripts/android-start.sh"
echo ""
echo "Lalu buka di browser atau aplikasi APK WACrew:"
echo "  http://127.0.0.1:3000/config#kredensial"
