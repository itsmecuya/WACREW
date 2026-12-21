"use client";

import Link from "next/link";
import { type RefObject, useEffect, useRef } from "react";
import { LANGUAGES, useI18n } from "@/lib/i18n";
import { usePromptInstalacao } from "./InstallButton";
import { useTema } from "./ThemeToggle";
import { Icone } from "./ui";

const ITEM =
  "flex min-h-[40px] w-full items-center gap-2.5 rounded-[9px] px-3 text-left text-[13.5px] text-fg outline-none hover:bg-elevated focus-visible:bg-elevated focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent";

export function MenuConta({
  usuario,
  aberto,
  onFechar,
  ancora,
  gatilho,
}: {
  usuario: string;
  aberto: boolean;
  onFechar: () => void;
  ancora: "trilho" | "barra";
  gatilho?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { escuro, alternar } = useTema();
  const { podeInstalar, instalar } = usePromptInstalacao();
  const { lang, setLang, t } = useI18n();

  useEffect(() => {
    if (!aberto) return;
    const itens = () => [...(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    itens()[0]?.focus();
    const tecla = (e: KeyboardEvent) => {
      const lista = itens();
      const i = lista.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") {
        e.preventDefault();
        onFechar();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const prox = (i + (e.key === "ArrowDown" ? 1 : -1) + lista.length) % lista.length;
        lista[prox]?.focus();
      } else if (e.key === "Tab") {
        onFechar();
      }
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (gatilho?.current?.contains(alvo)) return;
      if (ref.current && !ref.current.contains(alvo)) onFechar();
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fora);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fora);
    };
  }, [aberto, onFechar, gatilho]);

  if (!aberto) return null;

  const posicao =
    ancora === "trilho"
      ? "fixed left-[64px] bottom-2 w-64 max-h-[calc(100dvh-24px)] overflow-y-auto"
      : "fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] w-auto max-h-[calc(100dvh-96px)] overflow-y-auto";

  return (
    <>
      {ancora === "barra" && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[65] bg-black/35"
          onClick={onFechar}
        />
      )}
      <div
        ref={ref}
        role="menu"
        aria-label={t("menu_aria")}
        className={`pop-in z-[70] rounded-[14px] border border-line bg-surface p-2 [box-shadow:var(--float)] ${posicao}`}
      >
        <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-1 text-[12.5px] text-fg-faint">
          <span className="truncate">
            {t("menu_signed_in")} <span className="font-semibold text-fg">{usuario}</span>
          </span>
          <button
            type="button"
            onClick={onFechar}
            aria-label={t("notif_close")}
            className="hidden h-8 w-8 place-items-center rounded-[8px] text-fg-faint hover:bg-elevated hover:text-fg max-[860px]:grid"
          >
            <Icone nome="x" tamanho={16} />
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-2 gap-1.5 px-1">
          <Link
            href="/config"
            role="menuitem"
            onClick={onFechar}
            className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-line bg-elevated px-3 text-[13px] font-medium text-fg transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <Icone nome="sliders" tamanho={15} />
            <span className="truncate">{t("menu_settings")}</span>
          </Link>
          <Link
            href="/config#kredensial"
            role="menuitem"
            onClick={onFechar}
            className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-line bg-elevated px-3 text-[13px] font-medium text-fg transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <Icone nome="key" tamanho={15} />
            <span className="truncate">{t("menu_api_tokens")}</span>
          </Link>
        </div>

        <div className="mb-1 hidden grid-cols-2 gap-1.5 px-1 max-[860px]:grid">
          <Link
            href="/agenda"
            role="menuitem"
            onClick={onFechar}
            className="flex min-h-[40px] items-center gap-2 rounded-[9px] border border-line bg-surface-2 px-3 text-[13px] font-medium text-fg hover:bg-elevated"
          >
            <Icone nome="cal" tamanho={15} />
            <span>{t("nav_schedule")}</span>
          </Link>
          <Link
            href="/dashboard"
            role="menuitem"
            onClick={onFechar}
            className="flex min-h-[40px] items-center gap-2 rounded-[9px] border border-line bg-surface-2 px-3 text-[13px] font-medium text-fg hover:bg-elevated"
          >
            <Icone nome="chart" tamanho={15} />
            <span>{t("nav_dashboard")}</span>
          </Link>
        </div>

        <button
          type="button"
          role="menuitem"
          className={ITEM}
          onClick={() => {
            onFechar();
            window.dispatchEvent(new Event("cmdk:open"));
          }}
        >
          <Icone nome="search" tamanho={15} className="text-fg-faint" />
          <span>{t("menu_search")}</span>
        </button>
        <Link href="/panduan" role="menuitem" className={ITEM} onClick={onFechar}>
          <Icone nome="info" tamanho={15} className="text-fg-faint" />
          <span>Panduan &amp; Bantuan</span>
        </Link>
        <Link href="/config#kesiapan" role="menuitem" className={ITEM} onClick={onFechar}>
          <Icone nome="shield" tamanho={15} className="text-fg-faint" />
          <span>{t("menu_diagnostics")}</span>
        </Link>
        <Link href="/equipe" role="menuitem" className={ITEM} onClick={onFechar}>
          <Icone nome="users" tamanho={15} className="text-fg-faint" />
          <span>{t("menu_team")}</span>
        </Link>
        <Link href="/links" role="menuitem" className={ITEM} onClick={onFechar}>
          <Icone nome="link" tamanho={15} className="text-fg-faint" />
          <span>{t("menu_links")}</span>
        </Link>
        <Link href="/novo?modo=contato" role="menuitem" className={ITEM} onClick={onFechar}>
          <Icone nome="user" tamanho={15} className="text-fg-faint" />
          <span>{t("menu_contacts")}</span>
        </Link>

        <div className="my-1.5 border-y border-line px-2 py-2">
          <p className="mb-1.5 px-1 text-[11.5px] font-medium text-fg-faint">{t("menu_language")}</p>
          <div className="grid grid-cols-3 gap-1">
            {LANGUAGES.map((l) => {
              const ativo = lang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`flex h-8 items-center justify-center gap-1 rounded-[8px] border text-[12px] font-semibold transition-colors ${
                    ativo
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-surface-2 text-fg-dim hover:text-fg"
                  }`}
                >
                  <span aria-hidden>{l.flag}</span>
                  <span>{l.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {podeInstalar && (
          <button
            type="button"
            role="menuitem"
            className={ITEM}
            onClick={() => {
              instalar();
              onFechar();
            }}
          >
            <Icone nome="download" tamanho={15} className="text-fg-faint" />
            <span>{t("menu_install")}</span>
          </button>
        )}
        <button type="button" role="menuitem" className={ITEM} onClick={alternar}>
          <Icone nome={escuro ? "sun" : "moon"} tamanho={15} className="text-fg-faint" />
          <span>{escuro ? t("menu_theme_light") : t("menu_theme_dark")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          className={`${ITEM} text-danger`}
          onClick={async () => {
            await fetch("/api/logout", { method: "POST" }).catch(() => {});
            window.location.assign("/login");
          }}
        >
          <Icone nome="logout" tamanho={15} />
          <span>{t("menu_logout")}</span>
        </button>
      </div>
    </>
  );
}
