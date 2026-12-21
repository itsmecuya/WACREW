import { type NextRequest, NextResponse } from 'next/server';
import { guardOwnerOrLan } from '@/lib/api-guard';
import { GRUPOS_KREDENSIAL, lerKredensialStatus, simpanKredensial } from '@/lib/kredensial';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const negado = await guardOwnerOrLan(req, { requireOperator: true });
  if (negado) return negado;
  return NextResponse.json(
    {
      grupos: GRUPOS_KREDENSIAL,
      itens: lerKredensialStatus(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const negado = await guardOwnerOrLan(req, {
    checkCsrf: true,
    requireJson: true,
    requireOperator: true,
  });
  if (negado) return negado;

  let body: { valores?: Record<string, unknown>; remover?: unknown[] };
  try {
    body = (await req.json()) as { valores?: Record<string, unknown>; remover?: unknown[] };
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  try {
    const itens = await simpanKredensial(body);
    return NextResponse.json(
      { grupos: GRUPOS_KREDENSIAL, itens },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan kredensial.' },
      { status: 400 },
    );
  }
}
