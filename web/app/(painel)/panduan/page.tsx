import type { Metadata } from "next";
import { PanduanView } from "./PanduanView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Panduan & Bantuan",
};

export default function PanduanPage() {
  return <PanduanView />;
}
