import { type NextRequest, NextResponse } from 'next/server';
import { guardOwnerOrLan } from '@/lib/api-guard';
import { CONTROL_URL } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const negado = await guardOwnerOrLan(req);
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
