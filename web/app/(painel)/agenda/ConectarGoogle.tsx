"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CabecalhoPagina, Card, Icone } from "@/app/components/ui";
import { IcCalendario } from "./icones";

/** Antes da conexão: os passos de configuração (sem credencial) ou o botão de conectar. */
export function ConectarGoogle({ configurado, aviso }: { configurado: boolean; aviso: string | null }) {
  const [origem, setOrigem] = useState("");
  const [disalin, setDisalin] = useState(false);
  useEffect(() => setOrigem(window.location.origin), []);
  const callbackUrl = origem ? `${origem}/api/google/callback` : "/api/google/callback";

  async function salinCallback() {
    await navigator.clipboard.writeText(callbackUrl).catch(() => undefined);
    setDisalin(true);
    setTimeout(() => setDisalin(false), 1500);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CabecalhoPagina
        variante="barra"
        titulo="Jadwal"
        subtitulo={configurado ? "Google Kalender terputus" : "Google Kalender belum dikonfigurasi"}
      />
      <div className="grid flex-1 place-items-center overflow-y-auto bg-bg p-8 max-[860px]:p-4">
        <Card
          titulo={configurado ? "Hubungkan Google Kalender" : "Atur Google Kalender"}
          icone={<IcCalendario />}
          className="w-full max-w-[500px]"
        >
          {aviso && (
            <p role="alert" className="mb-3 rounded-control bg-danger-bg px-3 py-2 text-[13px] text-danger">
              {aviso}
            </p>
          )}
          {configurado ? (
            <>
              <p className="mb-4 text-[14px] leading-relaxed text-fg-dim">
                Hubungkan akun Google Anda sekali. Jadwal mingguan dari kalender Anda akan muncul di sini, acara bisa
                dibuat dan diubah, dan AI dapat menjadwalkan rapat.
              </p>
              <a
                href="/api/google/conectar"
                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-ink bg-ink px-3.5 text-[13px] font-medium text-on-ink transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[860px]:h-10"
              >
                Hubungkan Google
              </a>
            </>
          ) : (
            <>
              <p className="mb-3 text-[14px] leading-relaxed text-fg-dim">
                Jadwal menggunakan akun Google Anda melalui server. Untuk mengaktifkannya, buat akses di Google Cloud:
              </p>
              <ol className="list-decimal space-y-2.5 pl-5 text-[13.5px] leading-relaxed text-fg-dim marker:font-mono marker:text-fg-faint">
                <li>
                  Di Google Cloud, buat proyek lalu aktifkan <b className="font-medium text-fg">Google Calendar API</b>.
                </li>
                <li>
                  Di layar persetujuan OAuth (Eksternal), publikasikan aplikasi sebagai{" "}
                  <b className="font-medium text-fg">Dalam produksi</b>. Dalam mode “Pengujian”, koneksi berakhir tiap 7 hari.
                </li>
                <li className="space-y-1.5">
                  <span>
                    Buat <b className="font-medium text-fg">ID klien OAuth</b> bertipe Aplikasi Web dengan URI pengalihan:
                  </span>
                  <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 py-1 pl-2.5 pr-1">
                    <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-fg">{callbackUrl}</code>
                    <button
                      type="button"
                      onClick={() => void salinCallback()}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-fg-dim hover:bg-elevated hover:text-fg"
                    >
                      <Icone nome={disalin ? "check" : "copy"} className="h-3.5 w-3.5" />
                      {disalin ? "Disalin" : "Salin"}
                    </button>
                  </div>
                </li>
                <li>
                  Masukkan{" "}
                  <code className="rounded-[4px] bg-surface-2 px-1 font-mono text-[12.5px] text-fg">GOOGLE_CLIENT_ID</code> dan{" "}
                  <code className="rounded-[4px] bg-surface-2 px-1 font-mono text-[12.5px] text-fg">GOOGLE_CLIENT_SECRET</code>{" "}
                  langsung di dalam aplikasi tanpa perlu mengedit file{" "}
                  <code className="rounded-[4px] bg-surface-2 px-1 font-mono text-[12.5px] text-fg">.env</code>.
                </li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/config#kredensial"
                  className="inline-flex h-9 items-center gap-1.5 rounded-control border border-ink bg-ink px-3.5 text-[13px] font-medium text-on-ink transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[860px]:h-10"
                >
                  <Icone nome="key" tamanho={14} />
                  Isi di API &amp; Token
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
