"use client";

import { useCallback, useEffect, useState } from "react";
import { PWAInstallButton } from "@/app/components/pwa/PWAInstallButton";
import { useOnlineStatus } from "@/app/components/pwa/useOnlineStatus";
import { Badge, Button, Card, Icone, Toggle } from "@/app/components/ui";
import { ANCORA_CARD, type AoResumir } from "./secoes";

interface AlamatJaringan {
  interface: string;
  ip: string;
  url: string;
  qr: string;
}

interface RespostaJaringan {
  port: number;
  host: string;
  lokal: string;
  alamat: AlamatJaringan[];
}

interface LanDevicePublic {
  id: string;
  name: string;
  role: "operator" | "viewer";
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  active: boolean;
}

interface LanPairingSummary {
  requirePairing: boolean;
  hasActivePin: boolean;
  pinExpiresAt: string | null;
  devices: LanDevicePublic[];
}

const PERINTAH_TERMUX = [
  {
    id: "pkg",
    judul: "1. Pasang Node.js, ffmpeg, dan Git di Termux",
    perintah: "pkg update && pkg install -y nodejs-lts ffmpeg git termux-api",
  },
  {
    id: "setup",
    judul: "2. Siapkan dependensi WACrew & konfigurasi Android",
    perintah: "sh scripts/android-setup.sh",
  },
  {
    id: "start",
    judul: "3. Jalankan server lokal (dengan wake-lock)",
    perintah: "sh scripts/android-start.sh",
  },
];

/** Panduan Android & PWA: instalasi layar utama, kontrol WiFi/LAN dengan QR, Termux, dan APK Kotlin. */
export function AndroidCard({ aoResumir }: { aoResumir: AoResumir }) {
  const online = useOnlineStatus();
  const [disalin, setDisalin] = useState<string | null>(null);
  const [jaringan, setJaringan] = useState<RespostaJaringan | null>(null);
  const [memuatJaringan, setMemuatJaringan] = useState(false);
  const [pairing, setPairing] = useState<LanPairingSummary | null>(null);
  const [activePin, setActivePin] = useState<{ pin: string; expiresAt: string } | null>(null);
  const [pairingBusy, setPairingBusy] = useState(false);

  useEffect(() => {
    aoResumir("android", { texto: "LAN siap", tom: "ok" });
  }, [aoResumir]);

  const muatJaringan = useCallback(async () => {
    setMemuatJaringan(true);
    try {
      const [resNet, resPair] = await Promise.all([
        fetch("/api/config/jaringan", { cache: "no-store" }),
        fetch("/api/lan/pairing", { cache: "no-store" }),
      ]);
      if (resNet.ok) {
        setJaringan((await resNet.json()) as RespostaJaringan);
      }
      if (resPair.ok) {
        setPairing((await resPair.json()) as LanPairingSummary);
      }
    } catch {
      /* biarkan null jika gagal */
    } finally {
      setMemuatJaringan(false);
    }
  }, []);

  async function kelolaPairing(payload: Record<string, unknown>) {
    setPairingBusy(true);
    try {
      const res = await fetch("/api/lan/pairing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        pin?: string;
        expiresAt?: string;
        summary?: LanPairingSummary;
      } & Partial<LanPairingSummary>;
      if (data.pin && data.expiresAt) {
        setActivePin({ pin: data.pin, expiresAt: data.expiresAt });
      }
      if (data.summary) {
        setPairing(data.summary);
      } else if (Array.isArray(data.devices)) {
        setPairing(data as LanPairingSummary);
      }
    } finally {
      setPairingBusy(false);
    }
  }

  useEffect(() => {
    void muatJaringan();
  }, [muatJaringan]);

  async function salin(id: string, teks: string) {
    await navigator.clipboard.writeText(teks).catch(() => undefined);
    setDisalin(id);
    setTimeout(() => setDisalin((cur) => (cur === id ? null : cur)), 1500);
  }

  return (
    <Card
      id="android"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo="Android, PWA & Kontrol WiFi/LAN"
      icone={<Icone nome="phone" />}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface-2/40 p-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[13.5px] font-semibold text-fg">Pasang sebagai Aplikasi (PWA)</h3>
              <Badge variant={online ? "ok" : "warn"}>{online ? "Online" : "Offline"}</Badge>
            </div>
            <p className="max-w-[58ch] text-[12.5px] leading-relaxed text-fg-dim">
              Pasang panel WACrew ke layar utama Android/tablet agar tampil layar penuh tanpa bilah browser.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <section className="space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold text-fg">Kontrol Lewat WiFi / LAN yang Sama</h3>
              <p className="max-w-[64ch] text-[12.5px] leading-relaxed text-fg-faint">
                Server berjalan di <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[12px]">0.0.0.0:{jaringan?.port ?? 3000}</code>.{" "}
                Buka alamat di bawah (atau pindai QR) dari HP, tablet, atau komputer lain yang terhubung ke WiFi/LAN yang sama.
              </p>
            </div>
            <Button size="sm" variant="subtle" loading={memuatJaringan} onClick={() => void muatJaringan()}>
              <Icone nome="refresh" tamanho={13} />
              Perbarui IP
            </Button>
          </div>

          {jaringan && jaringan.alamat.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 max-[860px]:grid-cols-1">
              {jaringan.alamat.map((a) => (
                <div
                  key={`${a.interface}-${a.ip}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-2/40 p-3"
                >
                  {a.qr && (
                    // biome-ignore lint/performance/noImgElement: data URL lokal QR jaringan
                    <img
                      src={a.qr}
                      alt={`QR Code untuk membuka ${a.url}`}
                      width={92}
                      height={92}
                      className="h-[92px] w-[92px] shrink-0 rounded-md border border-line bg-white p-1"
                    />
                  )}
                  <div className="min-w-[160px] flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{a.interface}</Badge>
                      <span className="font-mono text-[11.5px] text-fg-faint">{a.ip}</span>
                    </div>
                    <code className="block break-all font-mono text-[12.5px] font-medium text-fg">{a.url}</code>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void salin(`lan-${a.ip}`, a.url)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[12px] font-medium text-fg-dim hover:bg-elevated hover:text-fg"
                      >
                        <Icone nome={disalin === `lan-${a.ip}` ? "check" : "copy"} className="h-3.5 w-3.5" />
                        {disalin === `lan-${a.ip}` ? "Disalin" : "Salin URL"}
                      </button>
                      <a
                        href={a.url}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[12px] font-medium text-fg-dim hover:bg-elevated hover:text-fg"
                      >
                        <Icone nome="link" className="h-3.5 w-3.5" />
                        Buka
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface-2/40 px-3 py-2.5 text-[12.5px] text-fg-faint">
              Belum ada IP LAN terdeteksi. Saat dijalankan di komputer atau Termux yang terhubung WiFi, alamat seperti{" "}
              <code className="font-mono text-fg">http://192.168.1.x:3000</code> akan tampil otomatis di sini.
            </p>
          )}
        </section>

        <section className="space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold text-fg">Keamanan &amp; Pairing Perangkat LAN</h3>
              <p className="max-w-[64ch] text-[12.5px] leading-relaxed text-fg-faint">
                Buat PIN 6 digit sekali pakai (berlaku 5 menit) untuk menautkan HP/tablet/laptop di WiFi yang sama, serta cabut sesi perangkat kapan saja.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="subtle"
                disabled={pairingBusy}
                onClick={() => void kelolaPairing({ action: "create-pin", role: "operator" })}
              >
                <Icone nome="shield" tamanho={13} />
                Buat PIN Pairing
              </Button>
              {pairing && pairing.devices.some((d) => d.active) && (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pairingBusy}
                  onClick={() => void kelolaPairing({ action: "revoke-all" })}
                >
                  Cabut Semua
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2/40 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-fg">Wajibkan PIN untuk akses non-lokal</p>
              <p className="text-[12px] text-fg-faint">
                Akses LAN privat (192.168.x.x / 10.x.x.x / 172.16-31.x.x) selalu meminta PIN. Aktifkan opsi ini untuk mewajibkan PIN di semua alamat selain perangkat utama.
              </p>
            </div>
            <Toggle
              checked={Boolean(pairing?.requirePairing)}
              disabled={pairingBusy || !pairing}
              aria-label="Wajibkan PIN untuk akses non-lokal"
              onChange={(next) => void kelolaPairing({ action: "toggle-required", required: next })}
            />
          </div>

          {activePin && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent bg-accent-soft px-3.5 py-2.5">
              <div>
                <p className="text-[11.5px] font-medium text-accent">PIN Pairing Aktif (Sekali Pakai)</p>
                <p className="font-mono text-[22px] font-bold tracking-[0.25em] text-fg">{activePin.pin}</p>
              </div>
              <Button size="sm" variant="subtle" onClick={() => void salin("lan-pin", activePin.pin)}>
                <Icone nome={disalin === "lan-pin" ? "check" : "copy"} tamanho={13} />
                {disalin === "lan-pin" ? "Disalin" : "Salin PIN"}
              </Button>
            </div>
          )}

          {pairing && pairing.devices.length > 0 ? (
            <div className="space-y-2">
              {pairing.devices.slice(0, 8).map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-fg">{d.name}</span>
                    <span className="ml-2 text-fg-faint">{d.role}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={d.active ? "ok" : "neutral"}>{d.active ? "Aktif" : "Dicabut"}</Badge>
                    {d.active && (
                      <Button
                        size="sm"
                        variant="subtle"
                        disabled={pairingBusy}
                        onClick={() => void kelolaPairing({ action: "revoke", deviceId: d.id })}
                      >
                        Cabut
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[12px] text-fg-faint">
              Belum ada perangkat LAN yang ditautkan. Gunakan tombol <strong>Buat PIN Pairing</strong> di atas untuk menambahkan perangkat baru.
            </p>
          )}
        </section>

        <section className="space-y-3 border-t border-line pt-4">
          <div>
            <h3 className="text-[13.5px] font-semibold text-fg">Opsi Tambahan: Server via Termux</h3>
            <p className="text-[12.5px] text-fg-faint">
              Jalankan kolektor WhatsApp + panel web langsung dari ponsel Android tanpa PC. Setelah berjalan, buka{" "}
              <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[12px]">http://127.0.0.1:3000</code>{" "}
              lalu isi semua API key melalui menu <strong>API &amp; Token</strong> di atas.
            </p>
          </div>

          <div className="space-y-2.5">
            {PERINTAH_TERMUX.map((item) => (
              <div key={item.id} className="space-y-1">
                <p className="text-[12px] font-medium text-fg-dim">{item.judul}</p>
                <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 py-1.5 pl-3 pr-1.5">
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-fg">
                    {item.perintah}
                  </code>
                  <button
                    type="button"
                    onClick={() => void salin(item.id, item.perintah)}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-fg-dim hover:bg-elevated hover:text-fg"
                  >
                    <Icone nome={disalin === item.id ? "check" : "copy"} className="h-3.5 w-3.5" />
                    {disalin === item.id ? "Disalin" : "Salin"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 border-t border-line pt-4 text-[12.5px] max-[860px]:grid-cols-1">
          <div className="rounded-lg border border-line bg-surface-2/40 p-3">
            <h4 className="font-semibold text-fg">Pembungkus APK Android Studio</h4>
            <p className="mt-1 leading-relaxed text-fg-dim">
              Proyek Kotlin siap buka tersedia di folder{" "}
              <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[12px]">android/</code>{" "}
              lengkap dengan <strong>WebView</strong> (URL server bisa diubah ke IP Termux maupun IP WiFi/LAN) dan{" "}
              <strong>Foreground Service</strong> agar koneksi tetap hidup di latar belakang. Buka folder tersebut di
              Android Studio untuk membangun file{" "}
              <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[12px]">.apk</code>.
            </p>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/40 p-3">
            <h4 className="font-semibold text-fg">Catatan Kompatibilitas Android</h4>
            <ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed text-fg-dim">
              <li>Gunakan mesin transkripsi <strong>OpenRouter STT</strong> (cloud).</li>
              <li>MLX Whisper hanya untuk Mac Apple Silicon; Orca CLI hanya untuk desktop.</li>
              <li>Matikan optimasi baterai Android untuk Termux agar kolektor tidak dihentikan sistem.</li>
            </ul>
          </div>
        </section>
      </div>
    </Card>
  );
}
