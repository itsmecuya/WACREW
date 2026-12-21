"use client";

import { Icone } from "@/app/components/ui";
import { useOnlineStatus } from "./useOnlineStatus";

/** Pita pemberitahuan ringan saat perangkat kehilangan koneksi jaringan. */
export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-warn/40 bg-warn-bg px-3.5 py-2 text-[12.5px] font-medium text-warn shadow-lg"
    >
      <Icone nome="alert" tamanho={14} />
      Sedang offline — perubahan akan tertunda sampai koneksi kembali.
    </div>
  );
}
