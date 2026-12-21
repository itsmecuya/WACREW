"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, CabecalhoPagina, Card, CorpoPagina, Grade12, Icone, type NomeIcone } from "@/app/components/ui";
import { useUxMode } from "@/lib/ux-mode";

interface KesiapanSnapshot {
  collector: { state: string; open: boolean; pairing: boolean };
  auth: { hasSession: boolean; files: number };
  credentials: { configured: number; total: number };
  storage: { groupDirs: number; dataFiles: number };
  runtime: { embeddedAndroid: boolean; nodeVersion: string };
}

interface OnboardingStep {
  id: string;
  judul: string;
  ringkas: string;
  manfaat: string;
  ctaLabel: string;
  ctaHref: string;
  icone: NomeIcone;
  opsional?: boolean;
}

const STEPS: OnboardingStep[] = [
  {
    id: "welcome",
    judul: "Kenali WA-CREW",
    ringkas: "Satu aplikasi untuk mengelola pesan WhatsApp, pelanggan, balasan AI, dan jadwal tanpa perlu VPS atau terminal.",
    manfaat: "Semua data tersimpan lokal di perangkat Anda dan dapat dibuka dari perangkat lain di WiFi yang sama dengan aman.",
    ctaLabel: "Lihat Ringkasan Hari Ini",
    ctaHref: "/",
    icone: "sun",
  },
  {
    id: "whatsapp",
    judul: "Hubungkan WhatsApp",
    ringkas: "Buka Pengaturan Koneksi lalu pilih Kode QR atau Kode Pairing 8 karakter menggunakan nomor telepon internasional.",
    manfaat: "Sesi terenkripsi AES-256-GCM sehingga tetap aman dan tersambung ulang setelah aplikasi dibuka kembali.",
    ctaLabel: "Hubungkan WhatsApp",
    ctaHref: "/config#conexao",
    icone: "phone",
  },
  {
    id: "groups",
    judul: "Pilih Grup & Percakapan",
    ringkas: "Tentukan grup atau kontak pelanggan yang ingin dipantau agar kotak masuk tetap fokus dan rapi.",
    manfaat: "Pesan penting tidak tenggelam, dan setiap percakapan memiliki status serta riwayat yang jelas.",
    ctaLabel: "Atur Grup",
    ctaHref: "/config#grupos",
    icone: "users",
  },
  {
    id: "ai",
    judul: "Siapkan AI & Transkripsi (Opsional)",
    ringkas: "Tambahkan kunci API penyedia AI atau OpenRouter STT melalui halaman API & Token agar balasan cerdas dan transkrip suara aktif.",
    manfaat: "Kunci API disimpan hanya di sisi server/perangkat lokal dan tidak pernah ditampilkan kembali secara utuh.",
    ctaLabel: "Buka API & Token",
    ctaHref: "/config#kredensial",
    icone: "key",
    opsional: true,
  },
  {
    id: "lan",
    judul: "Akses dari Perangkat Lain & Android (Opsional)",
    ringkas: "Aktifkan Mode Lanjutan untuk membuat PIN pairing 6 digit agar laptop atau tablet di WiFi yang sama bisa membuka dashboard.",
    manfaat: "Setiap perangkat dapat dicabut aksesnya kapan saja tanpa mengganggu sesi WhatsApp utama.",
    ctaLabel: "Kelola LAN & Android",
    ctaHref: "/config#android",
    icone: "shield",
    opsional: true,
  },
];

const FAQ_ITEMS: Array<{ q: string; a: string; tip?: string }> = [
  {
    q: "Apakah saya perlu menyewa VPS atau memakai Termux?",
    a: "Tidak. WA-CREW dirancang sebagai aplikasi Android mandiri. Saat memakai aplikasi Android, mesin berjalan langsung di perangkat. Pada mode Web Preview ini, Anda dapat mencoba seluruh antarmuka, navigasi, dan pengaturan.",
  },
  {
    q: "Apa beda Kode QR dan Kode Pairing?",
    a: "Kode QR cocok jika Anda membuka WA-CREW di layar terpisah lalu memindai dengan ponsel WhatsApp. Kode Pairing 8 karakter cocok jika Anda membuka WA-CREW langsung dari ponsel yang sama — cukup masukkan nomor telepon dengan kode negara (mis. +62812...).",
  },
  {
    q: "Mengapa WhatsApp tertulis 'Engine offline'?",
    a: "Status tersebut muncul bila engine kolektor lokal belum berjalan. Di Web Preview, tampilan dan formulir tetap dapat diperiksa. Di perangkat Android atau server lokal, pastikan layanan server lokal aktif lalu tekan Hubungkan.",
    tip: "Jangan menghapus sesi atau menekan Keluar jika hanya terjadi gangguan jaringan sementara.",
  },
  {
    q: "Bagaimana cara mencegah perangkat lain di WiFi mengakses dashboard?",
    a: "WA-CREW mewajibkan PIN pairing 6 digit sekali pakai untuk setiap perangkat LAN privat. Buat PIN dari Pengaturan → Mode Lanjutan → Android & LAN, dan cabut perangkat lama kapan saja.",
  },
  {
    q: "Mengapa fitur transkripsi audio belum aktif?",
    a: "Di Android, gunakan layanan transkripsi cloud seperti OpenRouter STT melalui menu API & Token. Mesin desktop seperti MLX Whisper hanya tersedia di macOS Apple Silicon.",
  },
  {
    q: "Apa bedanya Mode Sederhana dan Mode Lanjutan?",
    a: "Mode Sederhana menampilkan pengaturan inti agar mudah dipahami pemula. Mode Lanjutan membuka kontrol teknis tambahan seperti sinkronisasi, radar, tim, aplikasi AI, dan pairing LAN Android.",
  },
];

const DONE_KEY = "wacrew:onboarding-done-v1";

export function PanduanView() {
  const { mode, setMode } = useUxMode();
  const [status, setStatus] = useState<KesiapanSnapshot | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [search, setSearch] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/config/kesiapan", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as KesiapanSnapshot);
    } catch {
      /* biarkan null jika offline */
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    try {
      const raw = window.localStorage.getItem(DONE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setDoneIds(parsed.filter((x): x is string => typeof x === "string"));
      }
    } catch {
      /* abaikan */
    }
  }, [loadStatus]);

  const toggleStep = (id: string) => {
    setDoneIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
      } catch {
        /* abaikan */
      }
      return next;
    });
  };

  const skipOptional = () => {
    const optionalIds = STEPS.filter((s) => s.opsional).map((s) => s.id);
    setDoneIds((prev) => {
      const next = [...new Set([...prev, ...optionalIds])];
      try {
        window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
      } catch {
        /* abaikan */
      }
      return next;
    });
  };

  const isAutoDone = (id: string): boolean => {
    if (!status) return false;
    if (id === "whatsapp") return status.collector.open || status.auth.hasSession;
    if (id === "groups") return status.storage.groupDirs > 0;
    if (id === "ai") return status.credentials.configured > 0;
    return false;
  };

  const completedCount = STEPS.filter((s) => doneIds.includes(s.id) || isAutoDone(s.id)).length;
  const filteredFaq = FAQ_ITEMS.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
  });

  return (
    <CorpoPagina>
      <CabecalhoPagina
        titulo="Panduan & Pusat Bantuan"
        subtitulo="Langkah cepat menyiapkan WA-CREW dan solusi praktis bila terjadi kendala."
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="subtle"
              onClick={() => setMode(mode === "simple" ? "advanced" : "simple")}
            >
              <Icone nome="sliders" tamanho={14} />
              {mode === "simple" ? "Aktifkan Mode Lanjutan" : "Kembali ke Mode Sederhana"}
            </Button>
            <Link
              href="/config#conexao"
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-ink px-3 text-[12.5px] font-medium text-on-ink transition-opacity hover:opacity-90"
            >
              <Icone nome="phone" tamanho={14} />
              Hubungkan WhatsApp
            </Link>
          </div>
        }
      />

      <Grade12 className="max-[860px]:gap-3.5">
        <Card
          largura="inteiro"
          titulo="Checklist Kesiapan Penggunaan"
          icone={<Icone nome="check" />}
          acoes={
            <Badge variant={completedCount === STEPS.length ? "ok" : "accent"}>
              {completedCount}/{STEPS.length} selesai
            </Badge>
          }
        >
          <div className="mb-4 space-y-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${Math.round((completedCount / STEPS.length) * 100)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-fg-faint">
              <span>
                Status engine:{" "}
                <strong className="text-fg">
                  {status?.collector.open
                    ? "Terhubung ke WhatsApp"
                    : status?.collector.pairing
                      ? "Menunggu pairing"
                      : "Menunggu koneksi engine lokal"}
                </strong>
              </span>
              <button
                type="button"
                onClick={skipOptional}
                className="font-medium text-accent hover:underline"
              >
                Lewati langkah opsional
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {STEPS.map((step, idx) => {
              const auto = isAutoDone(step.id);
              const checked = doneIds.includes(step.id) || auto;
              return (
                <div
                  key={step.id}
                  className={`flex flex-col gap-3 rounded-[12px] border p-3.5 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                    checked ? "border-ok-line bg-ok-soft/40" : "border-line bg-surface-2/40"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      aria-label={checked ? `Batal tandai ${step.judul}` : `Tandai selesai ${step.judul}`}
                      aria-pressed={checked}
                      className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-semibold transition-colors ${
                        checked
                          ? "border-ok bg-ok text-white"
                          : "border-line-2 bg-surface text-fg-dim hover:border-accent hover:text-accent"
                      }`}
                    >
                      {checked ? <Icone nome="check" tamanho={14} /> : idx + 1}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[14px] font-semibold text-fg">{step.judul}</h3>
                        {step.opsional && <Badge variant="neutral">Opsional</Badge>}
                        {auto && <Badge variant="ok">Terdeteksi otomatis</Badge>}
                      </div>
                      <p className="text-[13px] leading-relaxed text-fg-dim">{step.ringkas}</p>
                      <p className="text-[12px] leading-relaxed text-fg-faint">{step.manfaat}</p>
                    </div>
                  </div>
                  <Link
                    href={step.ctaHref}
                    className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 self-start rounded-[8px] border border-line bg-surface px-3 text-[12.5px] font-medium text-fg transition-colors hover:bg-elevated max-sm:ml-10 sm:self-auto"
                  >
                    <Icone nome={step.icone} tamanho={14} className="text-accent" />
                    <span>{step.ctaLabel}</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          largura="inteiro"
          titulo="Tanya Jawab & Solusi Kendala"
          icone={<Icone nome="info" />}
        >
          <div className="mb-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pertanyaan (mis. QR, pairing, LAN, baterai)…"
              aria-label="Cari pertanyaan bantuan"
              className="h-9 w-full max-w-[420px] rounded-[9px] border border-line bg-surface-2 px-3 text-[13px] text-fg outline-none placeholder:text-fg-faint focus:border-accent"
            />
          </div>

          <div className="divide-y divide-line rounded-[12px] border border-line">
            {filteredFaq.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-fg-faint">
                Tidak ada topik yang cocok dengan pencarian &ldquo;{search}&rdquo;.
              </p>
            ) : (
              filteredFaq.map((item, i) => {
                const expanded = openFaq === i;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaq(expanded ? null : i)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] font-medium text-fg hover:bg-surface-2/60"
                    >
                      <span>{item.q}</span>
                      <Icone
                        nome="chev-r"
                        tamanho={15}
                        className={`shrink-0 text-fg-faint transition-transform ${expanded ? "rotate-90" : ""}`}
                      />
                    </button>
                    {expanded && (
                      <div className="space-y-2 bg-surface-2/30 px-4 pb-3.5 pt-1 text-[13px] leading-relaxed text-fg-dim">
                        <p>{item.a}</p>
                        {item.tip && (
                          <p className="rounded-[8px] border border-accent-line bg-accent-soft px-3 py-2 text-[12px] text-fg">
                            <strong>Tip:</strong> {item.tip}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card largura="inteiro" titulo="Status Lingkungan Saat Ini" icone={<Icone nome="shield" />}>
          <div className="grid grid-cols-3 gap-3 text-[12.5px] max-[860px]:grid-cols-1">
            <div className="rounded-[10px] border border-line bg-surface-2/40 p-3">
              <p className="text-fg-faint">Mode Berjalan</p>
              <p className="mt-0.5 font-semibold text-fg">
                {status?.runtime.embeddedAndroid ? "Host Android Mandiri" : "Web Preview / Lokal"}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface-2/40 p-3">
              <p className="text-fg-faint">Mode Antarmuka</p>
              <p className="mt-0.5 font-semibold text-fg">
                {mode === "simple" ? "Mode Sederhana (Pemula)" : "Mode Lanjutan (Kontrol Penuh)"}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface-2/40 p-3">
              <p className="text-fg-faint">Catatan Pengujian Android</p>
              <p className="mt-0.5 font-semibold text-fg">Menunggu build APK &amp; uji perangkat fisik</p>
            </div>
          </div>
        </Card>
      </Grade12>
    </CorpoPagina>
  );
}
