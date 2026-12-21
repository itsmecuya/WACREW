import { existsSync, readdirSync, statSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { readSettings, readStatus } from "@/lib/config";
import { credenciaisDoDono, quemDoPedido, SESSION_COOKIE } from "@/lib/equipe/autenticar";
import { caminhoDoToken } from "@/lib/google/token-store";
import { apakahEnkripsiAktif, lerKredensialStatus } from "@/lib/kredensial";
import { DATA_DIR } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function pastikanDono(req: NextRequest): Promise<NextResponse | null> {
  const cred = credenciaisDoDono();
  if (!cred) return null;
  const quem = await quemDoPedido(
    req.headers.get("authorization"),
    req.cookies.get(SESSION_COOKIE)?.value,
    cred,
  );
  if (!quem) return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  if (quem.papel !== "dono") return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  return null;
}

function measureDirSafe(dir: string, depth = 0): { bytes: number; files: number } {
  if (depth > 2 || !existsSync(dir)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = measureDirSafe(full, depth + 1);
        bytes += sub.bytes;
        files += sub.files;
      } else if (entry.isFile()) {
        try {
          bytes += statSync(full).size;
          files += 1;
        } catch {
          // Lewati file yang berubah saat dibaca
        }
      }
    }
  } catch {
    // Abaikan direktori yang tidak bisa dibaca
  }
  return { bytes, files };
}

function listLanUrls(): string[] {
  const port = process.env.PORT?.trim() || "3000";
  const out: string[] = [];
  const ifaces = networkInterfaces();
  for (const addrs of Object.values(ifaces)) {
    if (!addrs) continue;
    for (const a of addrs) {
      if (!a.internal && a.family === "IPv4") out.push(`http://${a.address}:${port}`);
    }
  }
  return out.slice(0, 4);
}

export async function GET(req: NextRequest) {
  const negado = await pastikanDono(req);
  if (negado) return negado;

  const [status, settings] = await Promise.all([readStatus(), readSettings()]);
  const creds = lerKredensialStatus();
  const authDir = resolve(process.env.WAC_AUTH_DIR || join(DATA_DIR, "..", "auth"));
  const authStats = measureDirSafe(authDir, 1);
  const dataStats = measureDirSafe(DATA_DIR, 0);

  let groupDirs = 0;
  try {
    if (existsSync(DATA_DIR)) {
      groupDirs = readdirSync(DATA_DIR, { withFileTypes: true }).filter(
        (d) => d.isDirectory() && !d.name.startsWith("."),
      ).length;
    }
  } catch {
    groupDirs = 0;
  }

  const configuredCreds = creds.filter((c) => c.terpasang);
  const byGroup: Record<string, { configured: number; total: number }> = {};
  for (const c of creds) {
    const cur = byGroup[c.grupo] ?? { configured: 0, total: 0 };
    cur.total += 1;
    if (c.terpasang) cur.configured += 1;
    byGroup[c.grupo] = cur;
  }

  return NextResponse.json(
    {
      checkedAt: new Date().toISOString(),
      collector: {
        state: status.connection,
        open: status.connection === "open",
        pairing: status.connection === "connecting" || status.connection === "qr",
      },
      auth: { hasSession: authStats.files > 0, files: authStats.files },
      credentials: {
        configured: configuredCreds.length,
        total: creds.length,
        encryptedAtRest: apakahEnkripsiAktif(),
        byGroup,
      },
      google: { connected: existsSync(caminhoDoToken()) },
      storage: { dataBytes: dataStats.bytes, dataFiles: dataStats.files, groupDirs },
      settings: { model: settings.model, language: settings.language },
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        embeddedAndroid: Boolean(process.env.WAC_BUNDLE_ROOT),
        lanUrls: listLanUrls(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
