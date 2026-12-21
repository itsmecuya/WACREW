"use client";

import { Avatar, Card, cn, Icone } from "@/app/components/ui";
import { hhmm, minutosBrt } from "@/lib/agenda-semana";
import { tipoPeloSlug } from "@/lib/aparencia";
import type { DadosHoje } from "@/lib/hoje-atual";
import { agendaDoDia, ordenarTickets } from "@/lib/hoje";
import { rotasPainel } from "@/lib/rotas-painel";
import { LinkBotao, LinkRodape } from "./LinkBotao";
import { Linha, Texto, Vazio } from "./pecas";
import { useHoje } from "./ProvedorHoje";

const rotas = rotasPainel("dono");
/** Linhas da agenda que cabem no card, debaixo da faixa do dia. */
const ITENS_AGENDA = 4;
const TICKETS_VISIVEIS = 3;

function hora(ms: number): string {
  return hhmm(minutosBrt(ms));
}

/** O dia das 8 às 20 h com os compromissos e o agora, e a lista do dia. */
export function CardAgenda() {
  const { agoraMs, agenda } = useHoje();
  const dia = agenda.tipo === "ok" ? agendaDoDia(agenda.eventos, agoraMs, ITENS_AGENDA) : null;
  return (
    <Card
      largura="p"
      altura="padrao"
      icone={<Icone nome="cal" />}
      titulo="Jadwal hari ini"
      meta={<span className="font-mono tabular-nums">sekarang {hora(agoraMs)}</span>}
      rodape={
        <>
          <span>
            Google Kalender
            {dia && dia.restantes > 0 && <span className="font-mono tabular-nums"> · {dia.restantes} lagi</span>}
          </span>
          <LinkRodape href="/agenda">Buka jadwal</LinkRodape>
        </>
      }
    >
      {agenda.tipo === "carregando" && <Vazio titulo="Membaca jadwal…" />}
      {agenda.tipo === "nao-configurada" && (
        <Vazio titulo="Jadwal belum dikonfigurasi">Kredensial Google belum diatur di server untuk menghubungkan kalender.</Vazio>
      )}
      {agenda.tipo === "desconectada" && (
        <Vazio titulo="Google Kalender terputus">
          <p className="mb-3">Hubungkan akun Anda untuk melihat agenda hari ini di sini.</p>
          <LinkBotao href="/agenda" tamanho="sm">
            Hubungkan kalender
          </LinkBotao>
        </Vazio>
      )}
      {agenda.tipo === "erro" && <Vazio titulo="Jadwal tidak tersedia">{agenda.mensagem}</Vazio>}
      {dia && (
        <>
          <div
            role="img"
            aria-label={`Hari dari jam ${dia.inicioH} sampai ${dia.fimH} dengan ${dia.blocos.length} jadwal; sekarang jam ${hora(agoraMs)}`}
            className="relative mb-2.5 mt-0.5 h-[30px] rounded-[6px] bg-surface-2 shadow-[inset_0_0_0_1px_var(--color-line)]"
          >
            {dia.blocos.map((b) => (
              <span
                key={b.chave}
                className="absolute inset-y-[5px] rounded-[3px]"
                style={{
                  left: `${b.esquerda}%`,
                  width: `${b.largura}%`,
                  background: `color-mix(in srgb, ${b.cor} ${b.passado ? 22 : 55}%, var(--color-surface))`,
                }}
              />
            ))}
            {dia.agora !== null && (
              <span className="absolute -inset-y-[3px] -ml-px w-0.5 rounded-[1px] bg-danger" style={{ left: `${dia.agora}%` }} />
            )}
          </div>
          <div aria-hidden className="-mt-1 flex justify-between font-mono text-[10.5px] leading-none text-fg-faint">
            {dia.marcas.map((h) => (
              <span key={h}>{String(h).padStart(2, "0")}</span>
            ))}
          </div>
          {dia.itens.length === 0 ? (
            <p className="pt-10 text-center text-[12.5px] text-fg-faint">Tidak ada jadwal hari ini.</p>
          ) : (
            dia.itens.map((i) => {
              const destaque = i.estado === "agora" || i.estado === "proximo";
              return (
                <Linha key={i.chave} className={i.estado === "passado" ? "opacity-50" : undefined}>
                  <span
                    className={cn(
                      "w-11 shrink-0 leading-none",
                      i.quando === "seharian" ? "text-[11px]" : "font-mono text-[12.5px] font-medium tabular-nums",
                      destaque ? "text-accent" : "text-fg-dim",
                    )}
                  >
                    {i.quando}
                  </span>
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: i.cor }} />
                  <Texto titulo={<span className="truncate">{i.titulo}</span>} apoio={i.detalhe} destaque={destaque} />
                </Linha>
              );
            })
          )}
        </>
      )}
    </Card>
  );
}

/** Um segmento por balão do ticket: os que saíram, o que está sendo digitado e os que faltam. */
function Baloes({ enviados, total }: { enviados: number; total: number }) {
  return (
    <span role="img" aria-label={`${enviados} dari ${total} balasan terkirim`} className="mt-[7px] flex gap-[3px]">
      {Array.from({ length: total }, (_, k) => (
        <i
          // A posição é a identidade do balão.
          key={k}
          className={cn(
            "h-1 max-w-14 flex-1 rounded-[2px]",
            k < enviados
              ? "bg-id-ia"
              : k === enviados
                ? "bg-[linear-gradient(90deg,var(--color-id-ia)_50%,color-mix(in_srgb,var(--color-id-ia)_30%,var(--color-elevated))_50%)]"
                : "bg-elevated",
          )}
        />
      ))}
    </span>
  );
}

function Par({ n, rotulo, primeiro }: { n: number; rotulo: string; primeiro?: boolean }) {
  return (
    <div className={cn("min-w-0 px-3 py-2.5", !primeiro && "border-l border-line")}>
      <b className="block font-mono text-[18px] font-medium leading-none tracking-[-0.02em] tabular-nums">{n}</b>
      <span className="mt-1.5 block truncate text-[11.5px] text-fg-faint">{rotulo}</span>
    </div>
  );
}

/** O que a IA está entregando agora (fila do coletor) e o que ela fez hoje. */
export function CardIa({ ia, chats }: { ia: DadosHoje["ia"]; chats: DadosHoje["chats"] }) {
  const { fila } = useHoje();
  const tickets = fila.tipo === "ok" ? ordenarTickets(fila.tickets) : [];
  return (
    <Card
      largura="p"
      altura="padrao"
      icone={<Icone nome="spark" />}
      titulo="AI bekerja"
      meta={fila.tipo === "ok" ? <span className="font-mono tabular-nums">{tickets.length}</span> : undefined}
      rodape={<span>{ia.autonomo > 0 ? "di obrolan lain, kirim dengan konfirmasi" : "kirim dengan konfirmasi di semua obrolan"}</span>}
    >
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          {fila.tipo === "carregando" && <Vazio titulo="Membaca antrean pengiriman…" />}
          {fila.tipo === "indisponivel" && (
            <Vazio titulo="Antrean pengiriman tidak terjangkau">
              Antrean ada di kolektor. Saat kolektor merespons, pengiriman AI akan tampil di sini.
            </Vazio>
          )}
          {fila.tipo === "ok" && tickets.length === 0 && (
            <Vazio titulo="AI tidak sedang mengirim apa pun">
              Saat AI membalas klien, pengiriman akan muncul di sini dengan ritme alami.
            </Vazio>
          )}
          {tickets.slice(0, TICKETS_VISIVEIS).map((t) => {
            const chat = chats[t.slug] ?? { nome: t.slug, avatarPath: null };
            const entregando = t.estado === "entregando";
            return (
              <Linha key={t.ticket}>
                <Avatar
                  nome={chat.nome}
                  tipo={tipoPeloSlug(t.slug)}
                  fotoUrl={chat.avatarPath ? rotas.midia(chat.avatarPath) : null}
                  tamanho="sm"
                />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium text-fg">{chat.nome}</b>
                  <small className="mt-px block truncate text-[12.5px] text-fg-faint">
                    {entregando ? "mengirim dengan ritme alami" : `mulai pukul ${hora(Date.parse(t.entregarEm))}`}
                  </small>
                  {entregando && <Baloes enviados={t.enviados} total={t.total} />}
                </span>
                {entregando ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-id-ia">
                    <Icone nome="spark" />
                    <span className="font-mono tabular-nums">
                      {t.enviados} dari {t.total}
                    </span>
                  </span>
                ) : (
                  <LinkBotao href={rotas.chat(t.slug)} tamanho="sm">
                    Buka
                  </LinkBotao>
                )}
              </Linha>
            );
          })}
        </div>
        <div className="mt-3 grid shrink-0 grid-cols-3 rounded-[8px] bg-surface-2 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <Par primeiro n={ia.enviadasHoje} rotulo="terkirim hari ini" />
          <Par n={ia.interrompidasHoje} rotulo="dihentikan" />
          <Par n={ia.autonomo} rotulo="otomatis" />
        </div>
      </div>
    </Card>
  );
}
