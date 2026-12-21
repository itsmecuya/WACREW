import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Aktifkan output standalone khusus saat mengemas bundle APK Android.
  ...(process.env.WAC_ANDROID_BUNDLE === "1" ? { output: "standalone" as const } : {}),
  // Fixa a raiz de tracing nesta pasta (há lockfiles fora que confundem o Next).
  outputFileTracingRoot: path.join(__dirname),
  allowedDevOrigins: [
    "*.trycloudflare.com",
    "*.run.app",
    "127.0.0.1",
    "localhost",
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
    "*.local",
  ],
  experimental: {
    // O proxy guarda o corpo do pedido pra repassar à rota, com teto padrão de
    // 10 MB (acima disso trunca). Anexo vai até 64 MB nas rotas de envio.
    proxyClientMaxBodySize: "70mb",
  },
};

export default nextConfig;
