"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { pedirJson, useCarregar } from "@/app/components/pedirJson";
import { Badge, BotaoConfirmar, Card, Field, Icone, Input, Select } from "@/app/components/ui";
import type { GrupoKredensial, StatusKredensialItem } from "@/lib/kredensial";
import { Carregando, FalhaAoCarregar, RodapeSalvar, useSalvar } from "./partes";
import { ANCORA_CARD, type AoResumir } from "./secoes";

interface GrupoInfo {
  id: GrupoKredensial;
  judul: string;
  deskripsi: string;
}

interface RespostaKredensial {
  grupos: GrupoInfo[];
  itens: StatusKredensialItem[];
}

/**
 * Pengaturan API key & token manual di dalam aplikasi.
 * Nilai rahasia selalu disimpan di sisi server (data/.credentials.json, chmod 600)
 * dan tidak pernah dikirim balik secara utuh ke browser.
 */
export function KredensialCard({ aoResumir }: { aoResumir: AoResumir }) {
  const { dados, erro, recarregar } = useCarregar<RespostaKredensial>("/api/config/kredensial");
  const [itens, setItens] = useState<StatusKredensialItem[] | null>(null);
  const [grupos, setGrupos] = useState<GrupoInfo[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [tampil, setTampil] = useState<Record<string, boolean>>({});
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const salvar = useSalvar();

  const aplicarDados = useCallback((res: RespostaKredensial) => {
    setGrupos(res.grupos);
    setItens(res.itens);
    const inicial: Record<string, string> = {};
    for (const item of res.itens) {
      // Kolom rahasia selalu mulai kosong agar kunci asli tidak pernah berada di state browser.
      inicial[item.key] = item.secreto ? "" : item.nilaiTampil;
    }
    setDraft(inicial);
  }, []);

  useEffect(() => {
    if (dados) aplicarDados(dados);
  }, [aplicarDados, dados]);

  const totalTerpasang = useMemo(() => itens?.filter((i) => i.terpasang).length ?? 0, [itens]);

  useEffect(() => {
    if (!itens) return;
    aoResumir("kredensial", {
      texto: totalTerpasang ? `${totalTerpasang} terpasang` : "belum diatur",
      ...(totalTerpasang ? { tom: "ok" as const } : {}),
    });
  }, [aoResumir, itens, totalTerpasang]);

  const alterado = useMemo(() => {
    if (!itens) return false;
    return itens.some((item) => {
      const val = (draft[item.key] ?? "").trim();
      if (item.secreto) return val.length > 0;
      return val !== item.nilaiTampil.trim();
    });
  }, [draft, itens]);

  async function aoSalvar() {
    if (!itens) return;
    const valores: Record<string, string> = {};
    for (const item of itens) {
      const val = (draft[item.key] ?? "").trim();
      if (item.secreto) {
        if (val) valores[item.key] = val;
      } else if (val !== item.nilaiTampil.trim()) {
        valores[item.key] = val;
      }
    }
    if (!Object.keys(valores).length) return;
    setErroAcao(null);
    await salvar.rodar(async () => {
      const res = await pedirJson<RespostaKredensial>("/api/config/kredensial", {
        corpo: { valores },
      });
      aplicarDados(res);
    });
  }

  async function aoRemover(key: string) {
    setErroAcao(null);
    try {
      const res = await pedirJson<RespostaKredensial>("/api/config/kredensial", {
        corpo: { remover: [key] },
      });
      aplicarDados(res);
    } catch (e) {
      setErroAcao(e instanceof Error ? e.message : "Gagal menghapus kredensial.");
    }
  }

  return (
    <Card
      id="kredensial"
      largura="inteiro"
      className={ANCORA_CARD}
      titulo="API & Token (Input Manual)"
      icone={<Icone nome="key" />}
      rodape={
        itens ? (
          <RodapeSalvar
            info="Disimpan aman di server lokal (data/.credentials.json). Kosongkan kolom rahasia untuk mempertahankan nilai lama."
            estado={salvar.estado}
            erro={salvar.erro ?? erroAcao}
            alterado={alterado}
            aoSalvar={() => void aoSalvar()}
            rotulo="Simpan kredensial"
          />
        ) : undefined
      }
    >
      {erro ? (
        <FalhaAoCarregar erro={erro} aoTentar={() => void recarregar()} />
      ) : !itens ? (
        <Carregando linhas={4} />
      ) : (
        <div className="space-y-6">
          <p className="max-w-[68ch] text-[13.5px] leading-relaxed text-fg-dim">
            Masukkan seluruh kunci API, kredensial OAuth, dan token lokal langsung dari aplikasi tanpa
            perlu mengedit file <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[12px]">.env</code>.
            Kunci rahasia disimpan hanya di server dan disamarkan saat ditampilkan kembali.
          </p>

          {grupos.map((grupo) => {
            const lista = itens.filter((i) => i.grupo === grupo.id);
            if (!lista.length) return null;
            return (
              <section key={grupo.id} className="space-y-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-fg">{grupo.judul}</h3>
                  <p className="text-[12.5px] text-fg-faint">{grupo.deskripsi}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 max-[860px]:grid-cols-1">
                  {lista.map((item) => {
                    const inputId = `kred-${item.key}`;
                    const valor = draft[item.key] ?? "";
                    const visivel = Boolean(tampil[item.key]);
                    const labelStatus =
                      item.sumber === "app"
                        ? item.secreto && item.petunjukRahasia
                          ? `Tersimpan (${item.petunjukRahasia})`
                          : "Tersimpan di aplikasi"
                        : item.sumber === "env"
                          ? item.secreto && item.petunjukRahasia
                            ? `Dari .env (${item.petunjukRahasia})`
                            : "Dari .env"
                          : null;

                    return (
                      <div key={item.key} className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface-2/40 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label htmlFor={inputId} className="text-[12.5px] font-medium text-fg">
                            {item.label}
                          </label>
                          <div className="flex items-center gap-1.5">
                            {labelStatus && (
                              <Badge variant={item.sumber === "app" ? "ok" : "neutral"}>{labelStatus}</Badge>
                            )}
                            {item.sumber === "app" && (
                              <BotaoConfirmar
                                size="sm"
                                variante="danger"
                                pergunta={`Hapus ${item.label} dari aplikasi?`}
                                confirmar="Hapus"
                                aoConfirmar={() => aoRemover(item.key)}
                              >
                                Hapus
                              </BotaoConfirmar>
                            )}
                          </div>
                        </div>

                        <Field label={item.key} htmlFor={inputId} hint={item.descricao} className="[&>label]:sr-only">
                          {item.opcoes ? (
                            <Select
                              id={inputId}
                              value={valor}
                              onChange={(e) => setDraft((prev) => ({ ...prev, [item.key]: e.target.value }))}
                            >
                              {item.opcoes.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Select>
                          ) : item.secreto ? (
                            <div className="relative flex items-center">
                              <Input
                                id={inputId}
                                type={visivel ? "text" : "password"}
                                autoComplete="off"
                                spellCheck={false}
                                value={valor}
                                placeholder={
                                  item.terpasang
                                    ? "Biarkan kosong untuk mempertahankan kunci"
                                    : item.placeholder ?? "Masukkan kunci..."
                                }
                                onChange={(e) => setDraft((prev) => ({ ...prev, [item.key]: e.target.value }))}
                                className="pr-20 font-mono text-[12.5px]"
                              />
                              <button
                                type="button"
                                onClick={() => setTampil((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                                className="absolute right-2 rounded px-2 py-1 text-[11.5px] font-medium text-fg-dim hover:bg-elevated hover:text-fg"
                              >
                                {visivel ? "Sembunyi" : "Lihat"}
                              </button>
                            </div>
                          ) : (
                            <Input
                              id={inputId}
                              type="text"
                              autoComplete="off"
                              spellCheck={false}
                              value={valor}
                              placeholder={item.placeholder ?? ""}
                              onChange={(e) => setDraft((prev) => ({ ...prev, [item.key]: e.target.value }))}
                              className="font-mono text-[12.5px]"
                            />
                          )}
                        </Field>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );
}
