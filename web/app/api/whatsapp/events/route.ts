import { type NextRequest, NextResponse } from 'next/server';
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

  let upstream: Response;
  try {
    upstream = await fetch(`${CONTROL_URL}/whatsapp/events`, {
      cache: 'no-store',
      signal: req.signal,
      headers: { Accept: 'text/event-stream' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Engine WA-CREW belum berjalan.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { error: 'Stream event WhatsApp tidak tersedia.' },
      { status: upstream.status || 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
