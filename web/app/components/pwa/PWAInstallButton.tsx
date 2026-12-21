"use client";

import { useState } from "react";
import { Badge, Button, Icone } from "@/app/components/ui";
import { usePWAInstall } from "./usePWAInstall";

/**
 * Tombol pemasangan aplikasi (PWA) untuk Android Chrome & Desktop.
 * Jika browser tidak mengirim prompt otomatis, tampilkan panduan pemasangan manual.
 */
export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { canPrompt, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [tampilPanduan, setTampilPanduan] = useState(false);

  if (isInstalled) {
    return <Badge variant="ok">Terpasang sebagai aplikasi</Badge>;
  }

  async function onClick() {
    if (canPrompt) {
      await install();
      return;
    }
    setTampilPanduan((v) => !v);
  }

  return (
    <div className={compact ? "inline-flex items-center gap-2" : "space-y-2.5"}>
      <Button
        size="sm"
        variant={canPrompt ? "primary" : "subtle"}
        onClick={() => void onClick()}
      >
        <Icone nome="download" tamanho={14} />
        {canPrompt ? "Pasang di Perangkat" : "Cara Pasang di HP / Chrome"}
      </Button>

      {!compact && tampilPanduan && (
        <div className="rounded-lg border border-line bg-surface-2/60 p-3 text-[12.5px] leading-relaxed text-fg-dim">
          {isIOS ? (
            <p>
              Di Safari iOS: ketuk ikon <strong>Bagikan</strong> lalu pilih{" "}
              <strong>Tambahkan ke Layar Utama</strong>.
            </p>
          ) : isAndroid ? (
            <p>
              Di Chrome Android: ketuk menu <strong>⋮</strong> di kanan atas lalu pilih{" "}
              <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
            </p>
          ) : (
            <p>
              Buka alamat panel ini di <strong>Chrome Android</strong>, ketuk menu <strong>⋮</strong>{" "}
              lalu pilih <strong>Instal aplikasi</strong> agar berjalan layar penuh seperti aplikasi asli.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
