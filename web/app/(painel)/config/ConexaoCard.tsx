"use client";

import QRCode from "qrcode";
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, Icone, Input } from "@/app/components/ui";
import type { CollectorStatus } from "@/lib/config";
import { ANCORA_CARD, type AoResumir, type Resumo } from "./secoes";

type Conn = CollectorStatus["connection"];
type PairMode = "qr" | "code";
type ActionKind = "connect" | "disconnect" | "reconnect" | "logout" | "pairing-code";

const ESTADOS: Record<
  Conn,
  { selo: string; curto: string; badge: "ok" | "accent" | "danger" | "neutral"; tom?: Resumo["tom"] }
> = {
  open: { selo: "Terhubung", curto: "terhubung", badge: "ok", tom: "ok" },
  connecting: { selo: "Menghubungkan", curto: "menghubungkan", badge: "accent", tom: "accent" },
  qr: { selo: "Menunggu QR", curto: "QR", badge: "accent", tom: "accent" },
  close: { selo: "Terputus", curto: "terputus", badge: "danger", tom: "danger" },
  logged_out: { selo: "Sesi berakhir", curto: "keluar", badge: "danger", tom: "danger" },
  unknown: { selo: "Tanpa status", curto: "tanpa status", badge: "neutral" },
  offline: { selo: "Engine offline", curto: "offline", badge: "neutral" },
};

const PASSOS_QR = [
  "Buka WhatsApp di ponsel Anda.",
  "Ketuk Perangkat Tertaut › Tautkan Perangkat.",
  "Arahkan kamera ke kode QR di bawah ini.",
];

const PASSOS_KODE = [
  "Buka WhatsApp di ponsel Anda.",
  "Ketuk Perangkat Tertaut › Tautkan Perangkat.",
  "Pilih Tautkan dengan nomor telepon saja, lalu masukkan kode di atas.",
];

function formatNomor(jid: string | null | undefined): string | null {
  if (!jid) return null;
  const user = jid.split("@")[0]?.split(":")[0] ?? "";
  return user ? `+${user}` : null;
}

function formatWaktu(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatKode(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

function explicacao(conn: Conn, status: CollectorStatus | null): ReactNode {
  switch (conn) {
    case "open": {
      const n = status?.watchedCount ?? 0;
      const nomor = formatNomor(status?.accountJid);
      return (
        <>
          Terhubung ke WhatsApp{nomor ? ` (${nomor})` : ""}. Memantau{" "}
          <span className="font-mono tabular-nums text-fg">{n}</span> grup.
        </>
      );
    }
    case "connecting":
      return "Menghubungkan ke server WhatsApp menggunakan engine lokal…";
    case "close":
      return status?.manualDisconnect
        ? "Koneksi diputus sementara. Sesi Anda tetap tersimpan di perangkat — tekan Hubungkan Kembali kapan saja."
        : "Koneksi terputus sementara. Sesi tetap tersimpan dan sistem akan mencoba menyambung ulang otomatis.";
    case "logged_out":
      return "Sesi telah berakhir atau dikeluarkan. Silakan tautkan kembali melalui kode QR atau kode pairing.";
    case "unknown":
      return "Engine lokal aktif namun belum melaporkan status koneksi WhatsApp.";
    case "offline":
      return "Engine lokal WA-CREW belum berjalan. Pada aplikasi Android, buka menu Pengaturan Server lalu pilih Mulai Ulang Server Lokal.";
    default:
      return null;
  }
}

/**
 * Panel koneksi & pairing WhatsApp asli (real-time SSE + fallback polling):
 * - Render QR langsung dari event Baileys `connection.update`
 * - Alternatif Pairing Code 8 karakter via `requestPairingCode`
 * - Kontrol Connect, Disconnect sementara (sesi tetap aman), Reconnect, dan Logout/Hapus Sesi
 */
export function ConexaoCard({ aoResumir }: { aoResumir: AoResumir }) {
  const [status, setStatus] = useState<CollectorStatus | null>(null);
  const [pairMode, setPairMode] = useState<PairMode>("qr");
  const [phone, setPhone] = useState("");
  const [busyAction, setBusyAction] = useState<ActionKind | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/whatsapp/status", { cache: "no-store" });
      if (!res.ok) return;
      const dados = (await res.json()) as CollectorStatus;
      setStatus(dados);
    } catch {
      /* tetap tampilkan status terakhir bila koneksi sesaat terganggu */
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    void fetchStatus();

    const pollId = setInterval(() => {
      if (vivo) void fetchStatus();
    }, 3000);

    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/whatsapp/events");
      es.addEventListener("status", (evt) => {
        if (!vivo) return;
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as Partial<CollectorStatus>;
          setStatus((prev) => ({
            connection: (payload.connection as Conn) ?? prev?.connection ?? "unknown",
            qr: payload.qr === undefined ? (prev?.qr ?? null) : payload.qr,
            pairingCode:
              payload.pairingCode === undefined ? (prev?.pairingCode ?? null) : payload.pairingCode,
            lastConnectedAt:
              payload.lastConnectedAt === undefined
                ? (prev?.lastConnectedAt ?? null)
                : payload.lastConnectedAt,
            lastError:
              payload.lastError === undefined ? (prev?.lastError ?? null) : payload.lastError,
            accountJid:
              payload.accountJid === undefined ? (prev?.accountJid ?? null) : payload.accountJid,
            authenticated:
              payload.authenticated === undefined ? prev?.authenticated : payload.authenticated,
            hasSession: payload.hasSession === undefined ? prev?.hasSession : payload.hasSession,
            manualDisconnect:
              payload.manualDisconnect === undefined
                ? prev?.manualDisconnect
                : payload.manualDisconnect,
            sessionEncrypted:
              payload.sessionEncrypted === undefined
                ? prev?.sessionEncrypted
                : payload.sessionEncrypted,
            watchedCount: prev?.watchedCount ?? 0,
            updatedAt: new Date().toISOString(),
          }));
        } catch {
          /* abaikan paket SSE rusak */
        }
      });
    } catch {
      /* browser tanpa SSE tetap menggunakan polling */
    }

    return () => {
      vivo = false;
      clearInterval(pollId);
      es?.close();
    };
  }, [fetchStatus]);

  const conn = status?.connection ?? "offline";
  const estado = ESTADOS[conn] ?? ESTADOS.unknown;

  useEffect(() => {
    aoResumir("conexao", { texto: estado.curto, tom: estado.tom });
  }, [aoResumir, estado]);

  const runAction = async (action: ActionKind, payload?: Record<string, string>) => {
    setBusyAction(action);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch("/api/whatsapp/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(payload ?? {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        status?: CollectorStatus;
      };
      if (!res.ok) {
        setActionError(data.error ?? "Gagal memproses permintaan koneksi.");
        return;
      }
      if (data.status) {
        const nextStatus = data.status;
        setStatus((prev) => ({
          ...(prev ?? { connection: "unknown" as Conn, qr: null, watchedCount: 0, updatedAt: null }),
          ...nextStatus,
          connection: nextStatus.connection ?? prev?.connection ?? "unknown",
          qr: nextStatus.qr === undefined ? (prev?.qr ?? null) : nextStatus.qr,
          watchedCount: prev?.watchedCount ?? 0,
          updatedAt: new Date().toISOString(),
        }));
      }
      if (action === "disconnect") {
        setActionNotice("Koneksi diputus sementara. Sesi tersimpan tetap aman.");
      } else if (action === "connect" || action === "reconnect") {
        setActionNotice("Menghubungkan ke WhatsApp…");
      } else if (action === "logout") {
        setConfirmLogout(false);
        setActionNotice("Sesi lama telah diarsipkan. Kode QR baru akan muncul sebentar lagi.");
      } else if (action === "pairing-code" && data.code) {
        setStatus((prev) => (prev ? { ...prev, pairingCode: data.code } : prev));
        setActionNotice("Kode pairing berhasil dibuat dari server WhatsApp.");
      }
      void fetchStatus();
    } catch {
      setActionError("Tidak dapat menghubungi engine lokal.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestCode = (e: FormEvent) => {
    e.preventDefault();
    void runAction("pairing-code", { phone });
  };

  const copyPairingCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(formatKode(code));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      /* abaikan bila clipboard diblokir */
    }
  };

  const lastConnectedLabel = formatWaktu(status?.lastConnectedAt);
  const canPair = conn !== "open" && conn !== "offline";

  return (
    <Card
      id="conexao"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo="Koneksi WhatsApp"
      icone={<Icone nome="phone" />}
      acoes={
        <Badge variant={estado.badge} dot>
          {estado.selo}
        </Badge>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Ringkasan status & metadata sesi */}
        <div className="flex flex-col gap-2.5">
          <p className="text-[13.5px] leading-relaxed text-fg-dim">{explicacao(conn, status)}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-fg-faint">
            <span>
              Sesi tersimpan:{" "}
              <strong className="font-medium text-fg">
                {status?.hasSession ? "Ada" : "Belum ada"}
              </strong>
              {status?.sessionEncrypted ? " (terenkripsi AES-256-GCM)" : ""}
            </span>
            {lastConnectedLabel && (
              <span>
                Terakhir terhubung:{" "}
                <strong className="font-medium text-fg">{lastConnectedLabel}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Pesan error / info aman */}
        {(actionError || status?.lastError) && (
          <div
            role="alert"
            className="rounded-control border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-[13px] text-danger"
          >
            {actionError || status?.lastError}
          </div>
        )}
        {actionNotice && !actionError && (
          <div className="rounded-control border border-line-2 bg-elevated px-3.5 py-2.5 text-[13px] text-fg">
            {actionNotice}
          </div>
        )}

        {/* Area pairing asli: QR real-time & alternatif Pairing Code */}
        {canPair && (
          <div className="flex flex-col gap-4 rounded-card border border-line bg-surface-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant={pairMode === "qr" ? "primary" : "subtle"}
                  onClick={() => setPairMode("qr")}
                >
                  Kode QR
                </Button>
                <Button
                  size="sm"
                  variant={pairMode === "code" ? "primary" : "subtle"}
                  onClick={() => setPairMode("code")}
                >
                  Kode Pairing
                </Button>
              </div>
              <span className="text-[12px] text-fg-faint">Pembaruan real-time</span>
            </div>

            {pairMode === "qr" ? (
              conn === "qr" && status?.qr ? (
                <PareamentoQR qr={status.qr} />
              ) : (
                <div className="flex flex-col gap-2 py-4 text-[13px] text-fg-dim">
                  <span>
                    {conn === "close"
                      ? "Tekan Hubungkan WhatsApp untuk memulai sesi baru dan menampilkan kode QR asli."
                      : "Menunggu kode QR dari server WhatsApp…"}
                  </span>
                </div>
              )
            ) : (
              <div className="flex flex-col gap-4">
                <form onSubmit={handleRequestCode} className="flex flex-wrap items-end gap-2.5">
                  <div className="min-w-[220px] flex-1">
                    <label
                      htmlFor="wa-pair-phone"
                      className="mb-1.5 block text-[12.5px] font-medium text-fg"
                    >
                      Nomor WhatsApp (dengan kode negara)
                    </label>
                    <Input
                      id="wa-pair-phone"
                      inputMode="tel"
                      placeholder="Contoh: 628123456789"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                    />
                  </div>
                  <Button
                    type="submit"
                    loading={busyAction === "pairing-code"}
                    disabled={!phone.trim() || busyAction !== null}
                  >
                    Minta Kode Pairing
                  </Button>
                </form>

                {status?.pairingCode && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line-2 bg-surface px-4 py-3">
                    <div>
                      <p className="text-[11.5px] text-fg-faint">Masukkan kode ini di WhatsApp ponsel:</p>
                      <p className="mt-0.5 font-mono text-[22px] font-semibold tracking-[0.14em] text-fg">
                        {formatKode(status.pairingCode)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="subtle"
                      onClick={() => void copyPairingCode(status.pairingCode!)}
                    >
                      {copiedCode ? "Tersalin" : "Salin Kode"}
                    </Button>
                  </div>
                )}

                <ol className="flex flex-col gap-2 text-[13px] text-fg-dim">
                  {PASSOS_KODE.map((passo, i) => (
                    <li key={passo} className="flex items-start gap-2.5">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-elevated font-mono text-[11px] text-fg-dim">
                        {i + 1}
                      </span>
                      <span>{passo}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {/* Tombol manajemen koneksi nyata */}
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {conn !== "open" && (
            <Button
              variant="primary"
              loading={busyAction === "connect"}
              disabled={busyAction !== null || conn === "offline"}
              onClick={() => void runAction("connect")}
            >
              Hubungkan WhatsApp
            </Button>
          )}
          <Button
            variant="subtle"
            loading={busyAction === "reconnect"}
            disabled={busyAction !== null || conn === "offline"}
            onClick={() => void runAction("reconnect")}
          >
            Hubungkan Ulang
          </Button>
          {(conn === "open" || conn === "connecting" || conn === "qr") && (
            <Button
              variant="subtle"
              loading={busyAction === "disconnect"}
              disabled={busyAction !== null}
              onClick={() => void runAction("disconnect")}
            >
              Putuskan Sementara
            </Button>
          )}
          {!confirmLogout ? (
            <Button
              variant="danger"
              disabled={busyAction !== null || conn === "offline" || (!status?.hasSession && conn !== "open")}
              onClick={() => setConfirmLogout(true)}
            >
              Logout / Hapus Sesi
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-control border border-danger/30 bg-danger-bg px-3 py-1.5">
              <span className="text-[12.5px] text-danger">Hapus sesi &amp; tautkan ulang?</span>
              <Button
                size="sm"
                variant="danger"
                loading={busyAction === "logout"}
                onClick={() => void runAction("logout")}
              >
                Ya, Logout
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmLogout(false)}>
                Batal
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function PareamentoQR({ qr }: { qr: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(qr, { width: 232, margin: 2 })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [qr]);

  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
      <div className="grid h-[232px] w-[232px] shrink-0 place-items-center overflow-hidden rounded-card border border-line bg-white">
        {src ? (
          // biome-ignore lint/performance/noImgElement: data URL local dari QR asli Baileys
          <img src={src} alt="Kode QR untuk menghubungkan WhatsApp" width={232} height={232} />
        ) : (
          <span className="text-[12.5px] text-fg-faint">Membuat QR…</span>
        )}
      </div>
      <div className="min-w-[220px] flex-1">
        <ol className="flex flex-col gap-3">
          {PASSOS_QR.map((passo, i) => (
            <li key={passo} className="flex items-start gap-3 text-[13.5px] text-fg">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-elevated font-mono text-[12px] text-fg-dim">
                {i + 1}
              </span>
              <span className="pt-0.5">{passo}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-[52ch] text-[12.5px] leading-relaxed text-fg-faint">
          Kode QR ini berasal langsung dari engine Baileys lokal dan diperbarui otomatis saat kedaluwarsa. Biarkan layar ini terbuka hingga status berubah menjadi Terhubung.
        </p>
      </div>
    </div>
  );
}
