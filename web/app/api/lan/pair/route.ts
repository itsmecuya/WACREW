import { NextRequest, NextResponse } from 'next/server';
import {
  checkLanRateLimit,
  exchangePairingPin,
  LAN_DEVICE_COOKIE,
  LAN_DEVICE_TTL_MS,
} from '@/lib/lan-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clientKey(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'lan-client';
}

export async function POST(req: NextRequest) {
  const rl = checkLanRateLimit(clientKey(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  const body = (await req.json().catch(() => null)) as { pin?: string; deviceName?: string } | null;
  if (!body?.pin || typeof body.pin !== 'string') {
    return NextResponse.json({ error: 'Masukkan PIN pairing 6 digit.' }, { status: 400 });
  }

  const result = await exchangePairingPin(body.pin, body.deviceName || 'Perangkat LAN');
  if (!result) {
    return NextResponse.json({ error: 'PIN pairing tidak valid atau sudah kedaluwarsa.' }, { status: 401 });
  }

  const res = NextResponse.json(
    { ok: true, device: result.device },
    { headers: { 'Cache-Control': 'no-store' } },
  );
  res.cookies.set(LAN_DEVICE_COOKIE, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: Math.floor(LAN_DEVICE_TTL_MS / 1000),
  });
  return res;
}
