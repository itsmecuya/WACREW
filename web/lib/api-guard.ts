import { type NextRequest, NextResponse } from 'next/server';
import { credenciaisDoDono, quemDoPedido, SESSION_COOKIE } from './equipe/autenticar';
import { corpoEhJson, origemDoProprioSite } from './http-origem';
import {
  isLoopbackRequest,
  isPrivateLanRequest,
  LAN_DEVICE_COOKIE,
  readLanStore,
  verifyLanDeviceToken,
} from './lan-auth';

export interface GuardOptions {
  /** Tolak origin lintas situs pada permintaan mutasi (POST/PUT/PATCH/DELETE). */
  checkCsrf?: boolean;
  /** Wajibkan Content-Type application/json. */
  requireJson?: boolean;
  /** Tolak perangkat LAN dengan peran 'viewer' (khusus aksi perubahan). */
  requireOperator?: boolean;
}

/**
 * Penjaga autentikasi terpusat untuk rute sensitif:
 * 1) Bila PANEL_USER/PANEL_PASS diatur, wajib pemilik (dono).
 * 2) Bila belum diatur (mode lokal Android/desktop):
 *    - Loopback (127.0.0.1 / ::1 / localhost) diizinkan penuh.
 *    - Klien LAN privat (192.168.x.x / 10.x.x.x / 172.16-31.x.x) atau non-loopback
 *      saat `requirePairing` aktif wajib membawa cookie perangkat LAN yang valid.
 *    - Perangkat berstatus `viewer` tidak diizinkan menjalankan aksi `requireOperator`.
 */
export async function guardOwnerOrLan(
  req: NextRequest,
  options: GuardOptions = {},
): Promise<NextResponse | null> {
  if (options.checkCsrf && !origemDoProprioSite(req.headers)) {
    return NextResponse.json({ error: 'Asal permintaan ditolak.' }, { status: 403 });
  }
  if (options.requireJson && !corpoEhJson(req.headers)) {
    return NextResponse.json({ error: 'Gunakan Content-Type application/json.' }, { status: 415 });
  }

  const cred = credenciaisDoDono();
  if (cred) {
    const quem = await quemDoPedido(
      req.headers.get('authorization'),
      req.cookies.get(SESSION_COOKIE)?.value,
      cred,
    );
    if (!quem) {
      return NextResponse.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
    }
    if (quem.papel !== 'dono') {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }
    return null;
  }

  if (isLoopbackRequest(req.headers)) {
    return null;
  }

  const store = readLanStore();
  const mustPair = store.requirePairing || isPrivateLanRequest(req.headers);
  if (!mustPair) {
    return null;
  }

  const device = verifyLanDeviceToken(req.cookies.get(LAN_DEVICE_COOKIE)?.value);
  if (!device) {
    return NextResponse.json(
      { error: 'Perangkat LAN belum ditautkan. Masukkan PIN pairing di halaman /lan-pair.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  if (options.requireOperator && device.role !== 'operator') {
    return NextResponse.json(
      { error: 'Perangkat ini hanya memiliki izin lihat (viewer).' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return null;
}
