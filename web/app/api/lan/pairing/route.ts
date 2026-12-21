import { type NextRequest, NextResponse } from 'next/server';
import { guardOwnerOrLan } from '@/lib/api-guard';
import {
  createPairingPin,
  getLanPairingSummary,
  revokeAllLanDevices,
  revokeLanDevice,
  setLanPairingRequired,
} from '@/lib/lan-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const negado = await guardOwnerOrLan(req);
  if (negado) return negado;
  return NextResponse.json(getLanPairingSummary(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const negado = await guardOwnerOrLan(req, {
    checkCsrf: true,
    requireJson: true,
    requireOperator: true,
  });
  if (negado) return negado;

  const body = (await req.json().catch(() => null)) as {
    action?: string;
    role?: string;
    deviceId?: string;
    required?: boolean;
  } | null;

  if (!body?.action) {
    return NextResponse.json({ error: 'Aksi pairing diperlukan.' }, { status: 400 });
  }

  if (body.action === 'create-pin') {
    const role = body.role === 'viewer' ? 'viewer' : 'operator';
    const created = await createPairingPin(role);
    return NextResponse.json(
      { ...created, summary: getLanPairingSummary() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (body.action === 'toggle-required') {
    await setLanPairingRequired(Boolean(body.required));
    return NextResponse.json(getLanPairingSummary(), { headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'revoke') {
    if (!body.deviceId || typeof body.deviceId !== 'string') {
      return NextResponse.json({ error: 'ID perangkat diperlukan.' }, { status: 400 });
    }
    const ok = await revokeLanDevice(body.deviceId);
    if (!ok) return NextResponse.json({ error: 'Perangkat tidak ditemukan.' }, { status: 404 });
    return NextResponse.json(getLanPairingSummary(), { headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'revoke-all') {
    const revokedCount = await revokeAllLanDevices();
    return NextResponse.json(
      { revokedCount, summary: getLanPairingSummary() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
}
