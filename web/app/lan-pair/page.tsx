import type { Metadata } from "next";
import { Icone } from "@/app/components/ui";
import { LanPairForm } from "./LanPairForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tautkan Perangkat LAN",
};

export default async function LanPairPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/";

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="glass-panel w-full max-w-[420px] rounded-[20px] border border-line-2 p-6 [box-shadow:var(--float)]">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border border-accent-line bg-accent-soft text-accent">
            <Icone nome="shield" tamanho={20} />
          </span>
          <div>
            <h1 className="text-[18px] font-semibold tracking-tight text-fg">
              Tautkan Perangkat LAN
            </h1>
            <p className="text-[12.5px] text-fg-dim">
              Akses jaringan lokal dilindungi PIN sekali pakai.
            </p>
          </div>
        </div>

        <LanPairForm nextPath={nextPath} />

        <div className="mt-5 rounded-[10px] border border-line bg-surface-2/60 p-3 text-[12px] leading-relaxed text-fg-faint">
          <p className="font-medium text-fg-dim">Cara mendapatkan PIN:</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            <li>Buka WA-CREW langsung dari perangkat utama.</li>
            <li>Masuk ke menu Pengaturan → Android &amp; LAN.</li>
            <li>Ketuk Buat PIN Pairing lalu masukkan 6 digit angka di atas.</li>
          </ol>
        </div>
      </div>
    </main>
  );
}
