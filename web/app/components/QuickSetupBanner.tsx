"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icone } from "@/app/components/ui";
import { useI18n } from "@/lib/i18n";

const DISMISS_KEY = "wacrew:hide-setup-banner";

export function QuickSetupBanner() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* abaikan */
    }
    let cancelled = false;
    fetch("/api/config/kesiapan", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { credentials?: { configured: number } } | null) => {
        if (!cancelled && d && d.credentials && d.credentials.configured === 0) {
          setShow(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <div className="glass-panel mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-accent-line bg-accent-soft px-4 py-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-accent-line bg-surface-2 text-accent">
          <Icone nome="key" tamanho={15} />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-fg">{t("cfg_banner_title")}</p>
          <p className="text-[12.5px] text-fg-dim">{t("cfg_banner_desc")}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/panduan"
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-[12.5px] font-medium text-fg-dim transition-colors hover:bg-elevated hover:text-fg"
        >
          <Icone nome="info" tamanho={13} />
          <span>Panduan</span>
        </Link>
        <Link
          href="/config#kredensial"
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-ink px-3 text-[12.5px] font-medium text-on-ink transition-opacity hover:opacity-90"
        >
          <Icone nome="sliders" tamanho={13} />
          <span>{t("cfg_banner_cta")}</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setShow(false);
            try {
              window.sessionStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* abaikan */
            }
          }}
          aria-label={t("cfg_banner_dismiss")}
          className="grid h-8 w-8 place-items-center rounded-[8px] text-fg-faint hover:bg-surface hover:text-fg"
        >
          <Icone nome="x" tamanho={14} />
        </button>
      </div>
    </div>
  );
}
