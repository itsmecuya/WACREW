import { networkInterfaces } from "node:os";
import { type NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { guardOwnerOrLan } from "@/lib/api-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface AlamatJaringan {
  interface: string;
  ip: string;
  url: string;
  qr: string;
}

/**
 * Mendeteksi alamat IPv4 jaringan lokal (WiFi / LAN) agar perangkat Android,
 * tablet, atau komputer lain di jaringan yang sama dapat mengontrol WACrew.
 * Tidak mengembalikan rahasia atau kredensial apa pun.
 */
export async function GET(req: NextRequest) {
  const negado = await guardOwnerOrLan(req);
  if (negado) return negado;
  const port = process.env.PORT?.trim() || "3000";
  const interfaces = networkInterfaces();
  const kandidat: Array<{ iface: string; ip: string; score: number }> = [];

  for (const [iface, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.internal || addr.family !== "IPv4") continue;
      // Prioritaskan IP privat LAN standar (192.168.x.x > 10.x.x.x > 172.16-31.x.x).
      const score = addr.address.startsWith("192.168.")
        ? 3
        : addr.address.startsWith("10.")
          ? 2
          : /^172\.(1[6-9]|2\d|3[0-1])\./.test(addr.address)
            ? 1
            : 0;
      kandidat.push({ iface, ip: addr.address, score });
    }
  }

  kandidat.sort((a, b) => b.score - a.score || a.iface.localeCompare(b.iface));

  const daftar: AlamatJaringan[] = await Promise.all(
    kandidat.slice(0, 4).map(async (k) => {
      const url = `http://${k.ip}:${port}`;
      const qr = await QRCode.toDataURL(url, { width: 196, margin: 1 }).catch(() => "");
      return {
        interface: k.iface,
        ip: k.ip,
        url,
        qr,
      };
    }),
  );

  return NextResponse.json(
    {
      port: Number(port),
      host: "0.0.0.0",
      lokal: `http://127.0.0.1:${port}`,
      alamat: daftar,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
