"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker ringan agar aplikasi dapat dipasang sebagai PWA di Android. */
export function PWARegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Abaikan jika browser menolak SW (mis. HTTP non-localhost tanpa sertifikat).
    });
  }, []);

  return null;
}
