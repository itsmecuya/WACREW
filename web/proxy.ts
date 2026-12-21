import { type NextRequest, NextResponse } from "next/server";
import { credenciaisDoDono, quemDoPedido, SESSION_COOKIE } from "@/lib/equipe/autenticar";
import { decidir, ehNavegacao } from "@/lib/equipe/politica";
import {
  isLoopbackRequest,
  isPrivateLanRequest,
  LAN_DEVICE_COOKIE,
  readLanStore,
  verifyLanDeviceToken,
} from "@/lib/lan-auth";

/**
 * Autentikasi dan otorisasi panel.
 * - Jika PANEL_USER/PANEL_PASS diatur: wajib login pemilik/tim.
 * - Jika belum diatur (mode lokal Android/desktop): loopback selalu diizinkan,
 *   sedangkan perangkat LAN privat atau akses non-loopback saat `requirePairing`
 *   aktif wajib memiliki cookie perangkat LAN hasil pairing PIN 6 digit.
 */
export async function proxy(req: NextRequest) {
  const cred = credenciaisDoDono();
  if (!cred) {
    if (isLoopbackRequest(req.headers)) return NextResponse.next();
    const store = readLanStore();
    if (!store.requirePairing && !isPrivateLanRequest(req.headers)) {
      return NextResponse.next();
    }
    const device = verifyLanDeviceToken(req.cookies.get(LAN_DEVICE_COOKIE)?.value);
    if (device) return NextResponse.next();

    if (ehNavegacao(req.headers, req.method)) {
      const pairUrl = new URL("/lan-pair", req.url);
      const dest = req.nextUrl.pathname + req.nextUrl.search;
      if (dest !== "/" && dest !== "/lan-pair") pairUrl.searchParams.set("next", dest);
      return NextResponse.redirect(pairUrl);
    }
    return NextResponse.json(
      { error: "Perangkat LAN belum ditautkan. Gunakan PIN pairing terlebih dahulu." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const quem = await quemDoPedido(
    req.headers.get("authorization"),
    req.cookies.get(SESSION_COOKIE)?.value,
    cred,
  );
  const d = decidir(quem, req.nextUrl.pathname, ehNavegacao(req.headers, req.method));

  if (d.tipo === "login") {
    const login = new URL("/login", req.url);
    const dest = req.nextUrl.pathname + req.nextUrl.search;
    if (dest !== "/") login.searchParams.set("next", dest);
    return NextResponse.redirect(login);
  }
  if (d.tipo === "redirecionar") return NextResponse.redirect(new URL(d.para, req.url));
  if (d.tipo === "negar") {
    // Sem WWW-Authenticate: é ele que dispara o popup nativo do navegador.
    return new NextResponse(d.status === 401 ? "Autentikasi diperlukan." : "Akses ditolak.", {
      status: d.status,
    });
  }

  return NextResponse.next();
}

export const config = {
  // protege tudo, menos: assets estáticos do Next, favicon, o proxy da API de
  // controle, a API pública v1 e o MCP remoto (com auth própria por Bearer;
  // o MCP usa OAuth: descoberta, registro e token ficam abertos, a tela de
  // autorização não), o fluxo de login/pairing LAN e saída, o manifest e os ícones.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/control(?:/|$)|api/v1(?:/|$)|mcp$|\\.well-known/oauth-|api/oauth/(?:register|token)$|api/login(?:/|$)|api/lan/pair$|lan-pair$|api/checkout(?:/|$)|api/logout$|login$|privacidade$|manifest.webmanifest|sw.js|icon-192.png|icon-512.png|icon-maskable-512.png|apple-touch-icon.png).*)",
  ],
};
