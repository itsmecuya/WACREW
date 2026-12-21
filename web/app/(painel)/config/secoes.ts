import type { NomeIcone } from "@/app/components/ui";

export type IdSecao =
  | "kesiapan"
  | "bahasa"
  | "conexao"
  | "sincronizacao"
  | "grupos"
  | "radar"
  | "transcricao"
  | "time"
  | "apps"
  | "kredensial"
  | "android";

export interface Resumo {
  texto: string;
  tom?: "ok" | "danger" | "accent";
}

export type AoResumir = (id: IdSecao, resumo: Resumo) => void;

export const SECOES: Array<{
  id: IdSecao;
  rotulo: string;
  grupo: string;
  icone: NomeIcone;
  advanced?: boolean;
}> = [
  { id: "kesiapan", rotulo: "Kesiapan & Cadangan", grupo: "Ringkasan", icone: "shield" },
  { id: "bahasa", rotulo: "Bahasa & Tampilan", grupo: "Ringkasan", icone: "sun" },
  { id: "conexao", rotulo: "Koneksi", grupo: "WhatsApp", icone: "phone" },
  { id: "grupos", rotulo: "Grup", grupo: "WhatsApp", icone: "users" },
  { id: "sincronizacao", rotulo: "Sinkronisasi", grupo: "WhatsApp", icone: "refresh", advanced: true },
  { id: "transcricao", rotulo: "Transkripsi", grupo: "Notifikasi & audio", icone: "mic" },
  { id: "radar", rotulo: "Radar", grupo: "Notifikasi & audio", icone: "bell", advanced: true },
  { id: "time", rotulo: "Tim saya", grupo: "Orang", icone: "user", advanced: true },
  { id: "apps", rotulo: "Aplikasi AI", grupo: "Orang", icone: "link", advanced: true },
  { id: "kredensial", rotulo: "API & Token", grupo: "Android & Sistem", icone: "key" },
  { id: "android", rotulo: "Android & LAN", grupo: "Android & Sistem", icone: "download", advanced: true },
];

export const ANCORA_CARD = "scroll-mt-8 max-[1020px]:scroll-mt-20";
