"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CorpoPagina, Grade12, Icone, Segmentado } from "@/app/components/ui";
import { secaoAtiva } from "@/lib/secao-ativa";
import { type UxMode, useUxMode } from "@/lib/ux-mode";
import { AndroidCard } from "./AndroidCard";
import { AppsConectadosCard } from "./AppsConectadosCard";
import { BahasaCard } from "./BahasaCard";
import { ConexaoCard } from "./ConexaoCard";
import { GruposCard } from "./GruposCard";
import { KesiapanCard } from "./KesiapanCard";
import { KredensialCard } from "./KredensialCard";
import { NavSecoes } from "./NavSecoes";
import { RadarCard } from "./RadarCard";
import { type IdSecao, type Resumo, SECOES } from "./secoes";
import { SincronizacaoCard } from "./SincronizacaoCard";
import { TimeCard } from "./TimeCard";
import { TranscricaoCard } from "./TranscricaoCard";

/** Pengaturan: navigasi per bagian dengan Mode Sederhana (default) dan Mode Lanjutan. */
export function ConfigView() {
  const rolagem = useRef<HTMLDivElement>(null);
  const { mode, setMode } = useUxMode();
  const [ativa, setAtiva] = useState<IdSecao>("kesiapan");
  const [resumos, setResumos] = useState<Partial<Record<IdSecao, Resumo>>>({});

  const visibleSecoes = useMemo(
    () => (mode === "advanced" ? SECOES : SECOES.filter((s) => !s.advanced)),
    [mode],
  );

  const resumir = useCallback((id: IdSecao, r: Resumo) => {
    setResumos((prev) =>
      prev[id]?.texto === r.texto && prev[id]?.tom === r.tom ? prev : { ...prev, [id]: r },
    );
  }, []);

  useEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const base = el.getBoundingClientRect().top - el.scrollTop;
      const posicoes = visibleSecoes.flatMap((s) => {
        const alvo = document.getElementById(s.id);
        return alvo ? [{ id: s.id, topo: alvo.getBoundingClientRect().top - base }] : [];
      });
      const id = secaoAtiva(posicoes, {
        topo: el.scrollTop,
        altura: el.clientHeight,
        total: el.scrollHeight,
      });
      if (id) setAtiva(id as IdSecao);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    agendar();
    el.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      el.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      cancelAnimationFrame(quadro);
    };
  }, [visibleSecoes]);

  // Jika pengguna membuka tautan langsung ke bagian lanjutan (/config#android), aktifkan Mode Lanjutan otomatis.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const target = SECOES.find((s) => s.id === id);
    if (!target) return;
    if (target.advanced && mode !== "advanced") {
      setMode("advanced");
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
      });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [mode, setMode]);

  const irPara = useCallback((id: IdSecao) => {
    const alvo = document.getElementById(id);
    if (!alvo) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    alvo.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" });
    if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
    window.history.replaceState(null, "", `#${id}`);
    setAtiva(id);
  }, []);

  const showAdvanced = mode === "advanced";

  return (
    <CorpoPagina ref={rolagem}>
      <div className="glass-panel mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line px-4 py-3 min-[1021px]:max-w-[1160px]">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-fg">
            {showAdvanced ? "Mode Lanjutan Aktif" : "Mode Sederhana Aktif"}
          </p>
          <p className="text-[12.5px] text-fg-dim">
            {showAdvanced
              ? "Menampilkan seluruh pengaturan teknis, sinkronisasi, radar, tim, AI, dan LAN Android."
              : "Menampilkan pengaturan inti agar mudah dipahami pemula. Aktifkan Mode Lanjutan untuk kontrol penuh."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmentado<UxMode>
            rotulo="Mode pengaturan"
            valor={mode}
            aoMudar={setMode}
            opcoes={[
              { valor: "simple", rotulo: "Sederhana" },
              { valor: "advanced", rotulo: "Lanjutan" },
            ]}
          />
          <Link
            href="/panduan"
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-3 text-[12.5px] font-medium text-fg-dim transition-colors hover:bg-elevated hover:text-fg"
          >
            <Icone nome="info" tamanho={14} />
            <span>Panduan</span>
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-4 min-[1021px]:grid min-[1021px]:max-w-[1160px] min-[1021px]:grid-cols-[248px_minmax(0,1fr)] min-[1021px]:items-start min-[1021px]:gap-8">
        <NavSecoes ativa={ativa} resumos={resumos} aoIr={irPara} secoes={visibleSecoes} />
        <Grade12>
          <KesiapanCard aoResumir={resumir} />
          <BahasaCard aoResumir={resumir} />
          <ConexaoCard aoResumir={resumir} />
          <GruposCard aoResumir={resumir} />
          {showAdvanced && <SincronizacaoCard aoResumir={resumir} />}
          <TranscricaoCard aoResumir={resumir} />
          {showAdvanced && <RadarCard aoResumir={resumir} />}
          {showAdvanced && <TimeCard aoResumir={resumir} />}
          {showAdvanced && <AppsConectadosCard aoResumir={resumir} />}
          <KredensialCard aoResumir={resumir} />
          {showAdvanced && <AndroidCard aoResumir={resumir} />}
        </Grade12>
      </div>
    </CorpoPagina>
  );
}
