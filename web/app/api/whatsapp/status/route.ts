import { type NextRequest, NextResponse } from 'next/server';
import { readStatus } from '@/lib/config';
import { credenciaisDoDono, quemDoPedido, SESSION_COOKIE } from '@/lib/equipe/autenticar';
import { CONTROL_URL } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function pastikanDono(req: NextRequest): Promise<NextResponse | null> {
  const cred = credenciaisDoDono();
  if (!cred) return null;
  const quem = await quemDoPedido(
    req.headers.get('authorization'),
    req.cookies.get(SESSION_COOKIE)?.value,
    cred,
  );
  if (!quem) return NextResponse.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
  if (quem.papel !== 'dono') return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  return null;
}

export async function GET(req: NextRequest) {
  const negado = await pastikanDono(req);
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
