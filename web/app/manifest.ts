import type { MetadataRoute } from "next";

/** Manifest PWA agar WACrew dapat dipasang di Android & Desktop sebagai aplikasi mandiri. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WACrew — Layanan WhatsApp",
    short_name: "WACrew",
    description: "Layanan pelanggan WhatsApp: antrean, balasan, kontrak, dan jadwal dalam satu aplikasi.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#eef0f3",
    theme_color: "#4f46e5",
    categories: ["business", "productivity", "social"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
