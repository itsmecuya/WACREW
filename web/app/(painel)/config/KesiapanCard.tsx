"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Card, Icone } from "@/app/components/ui";
import { isValidLang, useI18n } from "@/lib/i18n";
import { ANCORA_CARD, type AoResumir } from "./secoes";

interface KesiapanData {
  checkedAt: string;
  collector: { state: string; open: boolean; pairing: boolean };
  auth: { hasSession: boolean; files: number };
  credentials: {
    configured: number;
    total: number;
    byGroup: Record<string, { configured: number; total: number }>;
  };
  google: { connected: boolean };
  storage: { dataBytes: number; dataFiles: number; groupDirs: number };
  settings: { model: string; language: string };
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    embeddedAndroid: boolean;
    lanUrls: string[];
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KesiapanCard({ aoResumir }: { aoResumir: AoResumir }) {
  const { lang, setLang, t } = useI18n();
  const [data, setData] = useState<KesiapanData | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/config/kesiapan", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as KesiapanData;
        setData(json);
        const score = [
          json.collector.open,
          json.auth.hasSession,
          json.credentials.configured > 0,
        ].filter(Boolean).length;
        aoResumir("kesiapan", {
          texto: `${score}/3`,
          tom: score === 3 ? "ok" : score >= 1 ? "accent" : undefined,
        });
      }
    } catch {
      /* biarkan state sebelumnya */
    } finally {
      setLoading(false);
    }
  }, [aoResumir]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = () => {
    const payload = {
      app: "wacrew",
      exportedAt: new Date().toISOString(),
      note: "Preferensi non-rahasia (kunci API & auth WhatsApp tidak disertakan demi keamanan).",
      preferences: {
        uiLanguage: lang,
        theme: (() => {
          try {
            return window.localStorage.getItem("wac-tema") || "system";
          } catch {
            return "system";
          }
        })(),
        transcribeModel: data?.settings.model || "",
        transcribeLanguage: data?.settings.language || "id",
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wacrew-backup-prefs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Cadangan preferensi berhasil diunduh.");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        preferences?: {
          uiLanguage?: string;
          theme?: string;
          transcribeModel?: string;
          transcribeLanguage?: string;
        };
      };
      const prefs = parsed?.preferences;
      if (!prefs || typeof prefs !== "object") {
        setNotice("Format file cadangan tidak valid.");
        return;
      }
      if (isValidLang(prefs.uiLanguage)) setLang(prefs.uiLanguage);
      if (prefs.theme === "light" || prefs.theme === "dark") {
        window.localStorage.setItem("wac-tema", prefs.theme);
        document.documentElement.dataset.theme = prefs.theme;
      }
      if (prefs.transcribeLanguage || prefs.transcribeModel) {
        await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(prefs.transcribeModel ? { model: prefs.transcribeModel } : {}),
            ...(prefs.transcribeLanguage ? { language: prefs.transcribeLanguage } : {}),
          }),
        }).catch(() => {});
      }
      setNotice("Preferensi berhasil dipulihkan.");
      void load();
    } catch {
      setNotice("Gagal membaca file cadangan.");
    }
  };

  const checks = data
    ? [
        {
          id: "collector",
          label: "Kolektor WhatsApp",
          detail: data.collector.open
            ? "Terhubung dan siap menerima pesan."
            : data.collector.pairing
              ? "Menunggu pemindaian kode QR."
              : `Status: ${data.collector.state}`,
          ok: data.collector.open,
          href: "#conexao",
        },
        {
          id: "auth",
          label: "Sesi Auth Lokal",
          detail: data.auth.hasSession
            ? `${data.auth.files} file sesi tersimpan secara lokal.`
            : "Belum ada sesi WhatsApp yang ditautkan.",
          ok: data.auth.hasSession,
          href: "#conexao",
        },
        {
          id: "creds",
          label: "API & Token Manual",
          detail: `${data.credentials.configured} dari ${data.credentials.total} kunci terisi di data/.credentials.json.`,
          ok: data.credentials.configured > 0,
          href: "#kredensial",
        },
        {
          id: "google",
          label: "Google Calendar OAuth",
          detail: data.google.connected
            ? "Token kalender tersimpan di perangkat."
            : "Opsional — belum dihubungkan.",
          ok: data.google.connected,
          href: "/agenda",
        },
      ]
    : [];

  return (
    <Card
      id="kesiapan"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo={t("cfg_ready_title")}
      acoes={
        <Button variant="subtle" size="sm" onClick={() => void load()} disabled={loading}>
          <Icone nome="refresh" tamanho={14} className={loading ? "animate-spin" : ""} />
          <span>{t("cfg_ready_refresh")}</span>
        </Button>
      }
    >
      <p className="text-[13px] leading-relaxed text-fg-dim">{t("cfg_ready_desc")}</p>

      {data && (
        <>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {checks.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-[10px] border border-line bg-surface-2 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-fg">{item.label}</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-fg-dim">{item.detail}</p>
                  </div>
                  <Badge variant={item.ok ? "ok" : "accent"}>
                    {item.ok ? t("cfg_ready_ok") : t("cfg_ready_warn")}
                  </Badge>
                </div>
                {!item.ok && (
                  <a
                    href={item.href}
                    className="inline-flex w-fit items-center gap-1 text-[12px] font-medium text-accent hover:underline"
                  >
                    <span>{t("cfg_ready_fix")}</span>
                    <Icone nome="chev-r" tamanho={13} />
                  </a>
                )}
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[10px] border border-line bg-surface px-3 py-2.5">
              <p className="text-[11px] text-fg-faint">Penyimpanan Data</p>
              <p className="mt-0.5 font-mono text-[13px] font-semibold text-fg">
                {formatBytes(data.storage.dataBytes)}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface px-3 py-2.5">
              <p className="text-[11px] text-fg-faint">Folder Grup</p>
              <p className="mt-0.5 font-mono text-[13px] font-semibold text-fg">
                {data.storage.groupDirs}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface px-3 py-2.5">
              <p className="text-[11px] text-fg-faint">Runtime Node.js</p>
              <p className="mt-0.5 font-mono text-[13px] font-semibold text-fg">
                {data.runtime.nodeVersion}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface px-3 py-2.5">
              <p className="text-[11px] text-fg-faint">Mode Host</p>
              <p className="mt-0.5 font-mono text-[12.5px] font-semibold text-fg">
                {data.runtime.embeddedAndroid ? "Android APK" : `${data.runtime.platform}/${data.runtime.arch}`}
              </p>
            </div>
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
        <Button variant="subtle" size="sm" onClick={handleExport}>
          <Icone nome="download" tamanho={14} />
          <span>{t("cfg_ready_export")}</span>
        </Button>
        <Button variant="subtle" size="sm" onClick={() => fileRef.current?.click()}>
          <Icone nome="history" tamanho={14} />
          <span>{t("cfg_ready_import")}</span>
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="sr-only"
          onChange={(e) => void handleImport(e)}
        />
        {notice && <span className="text-[12px] text-ok">{notice}</span>}
      </div>
    </Card>
  );
}
