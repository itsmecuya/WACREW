import type { Metadata } from "next";
import { CabecalhoPagina } from "@/app/components/ui";
import { ConfigView } from "./ConfigView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pengaturan" };

export default function ConfigPage() {
  return (
    <>
      <CabecalhoPagina
        variante="barra"
        titulo="Pengaturan"
        subtitulo={<span className="max-[860px]:hidden">Koneksi, grup, notifikasi, dan transkripsi</span>}
      />
      <ConfigView />
    </>
  );
}
