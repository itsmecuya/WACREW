"use client";

import { useEffect } from "react";
import { useTema } from "@/app/components/ThemeToggle";
import { Badge, Button, Card, Icone } from "@/app/components/ui";
import { LANGUAGES, useI18n } from "@/lib/i18n";
import { ANCORA_CARD, type AoResumir } from "./secoes";

export function BahasaCard({ aoResumir }: { aoResumir: AoResumir }) {
  const { lang, setLang, t } = useI18n();
  const { escuro, alternar } = useTema();
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    aoResumir("bahasa", { texto: current.short, tom: "ok" });
  }, [aoResumir, current.short]);

  return (
    <Card
      id="bahasa"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo={t("cfg_lang_title")}
      acoes={<Badge variant="ok">{current.flag} {current.short}</Badge>}
    >
      <p className="text-[13px] leading-relaxed text-fg-dim">{t("cfg_lang_desc")}</p>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {LANGUAGES.map((l) => {
          const ativa = l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              aria-pressed={ativa}
              onClick={() => setLang(l.code)}
              className={`flex min-h-[52px] items-center justify-between gap-2 rounded-[10px] border px-3.5 py-2.5 text-left transition-colors ${
                ativa
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface-2 text-fg hover:border-line-2 hover:bg-elevated"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="text-lg" aria-hidden>{l.flag}</span>
                <span className="text-[13.5px] font-medium">{l.label}</span>
              </span>
              {ativa && <Icone nome="check" tamanho={16} />}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-surface-2 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-fg">{t("cfg_lang_theme")}</p>
          <p className="text-[12px] text-fg-faint">
            {t("cfg_lang_saved")} {current.label} · {escuro ? t("menu_theme_dark") : t("menu_theme_light")}
          </p>
        </div>
        <Button variant="subtle" size="sm" onClick={alternar}>
          <Icone nome={escuro ? "sun" : "moon"} tamanho={14} />
          <span>{escuro ? t("menu_theme_light") : t("menu_theme_dark")}</span>
        </Button>
      </div>
    </Card>
  );
}
