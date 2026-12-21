import { NextRequest, NextResponse } from 'next/server';
import { credenciaisDoDono, quemDoPedido, SESSION_COOKIE } from '@/lib/equipe/autenticar';
import { corpoEhJson, origemDoProprioSite } from '@/lib/http-origem';
import { GRUPOS_KREDENSIAL, lerKredensialStatus, simpanKredensial } from '@/lib/kredensial';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Jika PANEL_USER/PASS aktif, hanya pemilik (dono) yang boleh mengelola kunci API. */
async function pastikanDono(req: NextRequest): Promise<NextResponse | null> {
  const cred = credenciaisDoDono();
  if (!cred) return null;
  const quem = await quemDoPedido(
    req.headers.get('authorization'),
    req.cookies.get(SESSION_COOKIE)?.value,
    cred,
  );
  if (!quem) return NextResponse.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
  if (quem.papel !== 'dono') return NextResponse.json({ error: 'Hanya pemilik yang dapat mengubah kunci API.' }, { status: 403 });
  return null;
}

export async function GET(req: NextRequest) {
  const negado = await pastikanDono(req);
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
  if (!origemDoProprioSite(req.headers)) {
    return NextResponse.json({ error: 'Asal permintaan ditolak.' }, { status: 403 });
  }
  if (!corpoEhJson(req.headers)) {
    return NextResponse.json({ error: 'Gunakan Content-Type application/json.' }, { status: 415 });
  }
  const negado = await pastikanDono(req);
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
