import { type NextRequest, NextResponse } from 'next/server';
import { guardOwnerOrLan } from '@/lib/api-guard';
import { readStatus } from '@/lib/config';
import { CONTROL_URL } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const negado = await guardOwnerOrLan(req);
  if (negado) return negado;

  const fileStatus = await readStatus();
  try {
    const res = await fetch(`${CONTROL_URL}/whatsapp/status`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) {
      const live = (await res.json()) as Record<string, unknown>;
      return NextResponse.json(
        {
          ...fileStatus,
          ...live,
          connection: typeof live.connection === 'string' ? live.connection : fileStatus.connection,
          qr: live.qr === undefined ? fileStatus.qr : live.qr,
          watchedCount: fileStatus.watchedCount,
          updatedAt: new Date().toISOString(),
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
  } catch {
    // Jika control server belum siap, kembalikan status terbaru dari file lokal.
  }

  return NextResponse.json(fileStatus, { headers: { 'Cache-Control': 'no-store' } });
}
