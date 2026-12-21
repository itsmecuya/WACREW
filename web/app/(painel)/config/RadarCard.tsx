"use client";

import { useEffect, useState } from "react";
import { mensagemDe, pedirJson, useCarregar } from "@/app/components/pedirJson";
import { haQuanto } from "@/app/components/tempo";
import { Card, Field, Icone, Input, Toggle } from "@/app/components/ui";
import { instanteLongo } from "@/lib/formatar-data";
import { lerMinutos } from "@/lib/minutos";
import { CampoMinutos, Carregando, FalhaAoCarregar, RodapeSalvar, useSalvar } from "./partes";
import { ANCORA_CARD, type AoResumir } from "./secoes";

interface ConfigRadar {
  ativo?: boolean;
  dataCorte?: string | null;
  prazoMinimoMin?: number;
  digestCooldownMin?: number;
}

interface Radar {
  config?: ConfigRadar;
  status?: { ultimaExecucao?: string | null; pendencias?: unknown[] } | null;
}

/** O servidor recusa acima de 7 dias. */
const MAX_MIN = 10080;

interface Campos {
  dataCorte: string;
  prazo: string;
  cooldown: string;
}

function camposDe(c: ConfigRadar | undefined): Campos {
  return {
    dataCorte: c?.dataCorte ?? "",
    prazo: String(c?.prazoMinimoMin ?? 120),
    cooldown: String(c?.digestCooldownMin ?? 120),
  };
}

/** Radar de sem-resposta: liga/desliga na hora; data de corte e prazos pelo Salvar. */
export function RadarCard({ aoResumir }: { aoResumir: AoResumir }) {
  const { dados, erro, recarregar } = useCarregar<Radar>("/api/radar");
  const [ativo, setAtivo] = useState(false);
  const [mudandoAtivo, setMudandoAtivo] = useState(false);
  const [erroAtivo, setErroAtivo] = useState<string | null>(null);
  const [salvos, setSalvos] = useState<Campos>(camposDe(undefined));
  const [campos, setCampos] = useState<Campos>(camposDe(undefined));
  const [invalidos, setInvalidos] = useState<{ prazo?: string; cooldown?: string }>({});
  const salvar = useSalvar();

  useEffect(() => {
    if (!dados) return;
    setAtivo(Boolean(dados.config?.ativo));
    setSalvos(camposDe(dados.config));
    setCampos(camposDe(dados.config));
  }, [dados]);

  useEffect(() => {
    if (dados) aoResumir("radar", { texto: ativo ? "aktif" : "nonaktif", tom: ativo ? "ok" : undefined });
  }, [aoResumir, ativo, dados]);

  async function alternar(v: boolean) {
    setAtivo(v);
    setMudandoAtivo(true);
    setErroAtivo(null);
    try {
      await pedirJson("/api/radar", { corpo: { ativo: v } });
    } catch (e) {
      setAtivo(!v);
      setErroAtivo(mensagemDe(e));
    } finally {
      setMudandoAtivo(false);
    }
  }

  async function aoSalvar() {
    const prazo = lerMinutos(campos.prazo, { max: MAX_MIN });
    const cooldown = lerMinutos(campos.cooldown, { max: MAX_MIN });
    setInvalidos({ prazo: prazo.ok ? undefined : prazo.erro, cooldown: cooldown.ok ? undefined : cooldown.erro });
    if (!prazo.ok || !cooldown.ok) return;
    const ok = await salvar.rodar(() =>
      pedirJson("/api/radar", {
        corpo: { ativo, dataCorte: campos.dataCorte || null, prazoMinimoMin: prazo.valor, digestCooldownMin: cooldown.valor },
      }),
    );
    if (ok) {
      const novos = { dataCorte: campos.dataCorte, prazo: String(prazo.valor), cooldown: String(cooldown.valor) };
      setSalvos(novos);
      setCampos(novos);
    }
  }

  const mudar = (k: keyof Campos) => (v: string) => {
    setCampos((c) => ({ ...c, [k]: v }));
    if (k !== "dataCorte") setInvalidos((i) => ({ ...i, [k]: undefined }));
  };

  const alterado = campos.dataCorte !== salvos.dataCorte || campos.prazo !== salvos.prazo || campos.cooldown !== salvos.cooldown;
  const ultima = dados?.status?.ultimaExecucao ?? null;
  const pendentes = dados?.status?.pendencias?.length;
  const info = !dados ? null : ultima ? (
    <span title={instanteLongo(ultima)}>
      Pemindaian terakhir {haQuanto(ultima)}
      {pendentes !== undefined && (
        <>
          {" · "}
          <span className="font-mono tabular-nums">{pendentes}</span> menunggu
        </>
      )}
    </span>
  ) : (
    "Belum pernah memindai"
  );

  return (
    <Card
      id="radar"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo="Radar belum dibalas"
      icone={<Icone nome="bell" />}
      acoes={
        dados ? (
          <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-fg-dim">
            {ativo ? "Aktif" : "Nonaktif"}
            <Toggle checked={ativo} onChange={(v) => void alternar(v)} disabled={mudandoAtivo} aria-label="Radar belum dibalas" />
          </label>
        ) : undefined
      }
      rodape={
        dados ? <RodapeSalvar info={info} estado={salvar.estado} erro={salvar.erro} alterado={alterado} aoSalvar={() => void aoSalvar()} /> : undefined
      }
    >
      {erro ? (
        <FalhaAoCarregar erro={erro} aoTentar={() => void recarregar()} />
      ) : !dados ? (
        <Carregando linhas={3} />
      ) : (
        <>
          <p className="max-w-[72ch] text-[13.5px] leading-relaxed text-fg-dim">
            Memberi tahu di chat WhatsApp Anda sendiri dan menandai klien di halaman Klien ketika seseorang belum dibalas
            melebihi batas waktu. Percakapan yang terhenti sebelum tanggal mulai akan dilewati.
          </p>
          {erroAtivo && <p className="mt-2 text-[12.5px] text-danger">Gagal mengubah radar: {erroAtivo}</p>}
          <div className="mt-4 grid grid-cols-3 gap-4 max-[860px]:grid-cols-1">
            <Field label="Mulai pantau sejak" htmlFor="radar-corte" hint="Tanpa tanggal, semua percakapan dihitung.">
              <Input id="radar-corte" type="date" value={campos.dataCorte} onChange={(e) => mudar("dataCorte")(e.target.value)} className="font-mono tabular-nums" />
            </Field>
            <Field label="Ingatkan setelah" htmlFor="radar-prazo" error={invalidos.prazo} hint="Belum dibalas selama ini akan memicu peringatan.">
              <CampoMinutos id="radar-prazo" valor={campos.prazo} aoMudar={mudar("prazo")} invalido={Boolean(invalidos.prazo)} />
            </Field>
            <Field label="Jeda antar peringatan" htmlFor="radar-cooldown" error={invalidos.cooldown} hint="Waktu minimum antara dua peringatan di chat Anda.">
              <CampoMinutos id="radar-cooldown" valor={campos.cooldown} aoMudar={mudar("cooldown")} invalido={Boolean(invalidos.cooldown)} />
            </Field>
          </div>
        </>
      )}
    </Card>
  );
}
