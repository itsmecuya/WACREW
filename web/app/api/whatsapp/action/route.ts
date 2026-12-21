import { type NextRequest, NextResponse } from 'next/server';
import { guardOwnerOrLan } from '@/lib/api-guard';
import { CONTROL_URL } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_ACTIONS = new Set(['connect', 'disconnect', 'reconnect', 'logout', 'pairing-code']);

export async function POST(req: NextRequest) {
  const negado = await guardOwnerOrLan(req, {
    checkCsrf: true,
    requireJson: true,
    requireOperator: true,
  });
  if (negado) return negado;

  const body = (await req.json().catch(() => null)) as {
    action?: string;
    phone?: string;
  } | null;

  if (!body?.action || !ALLOWED_ACTIONS.has(body.action)) {
    return NextResponse.json({ error: 'Aksi WhatsApp tidak valid.' }, { status: 400 });
  }

  try {
    const res = await fetch(`${CONTROL_URL}/whatsapp/${body.action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body.action === 'pairing-code' ? { phone: body.phone ?? '' } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json(data, {
      status: res.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Engine lokal WA-CREW tidak merespons. Pastikan server aktif.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
