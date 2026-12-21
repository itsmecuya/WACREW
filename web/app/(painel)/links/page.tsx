import type { Metadata } from "next";
import { LinksView } from "./LinksView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tautan proyek" };

export default function LinksPage() {
  return <LinksView />;
}
