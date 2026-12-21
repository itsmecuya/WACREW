/**
 * Colunas da tabela de clientes e o que o menu Colunas liga ou desliga. A coluna
 * Cliente é fixa e fica de fora: não dá para escondê-la. Puro, para o navegador.
 */
import type { ChaveOrdem } from './clientes-tabela';

export type ColunaId =
  | 'tipo'
  | 'etiquetas'
  | 'contrato'
  | 'uso'
  | 'atividade'
  | 'entregas'
  | 'esperando'
  | 'ultima'
  | 'renovacao'
  | 'msgsEntrega'
  | 'valorEntrega'
  | 'equipe'
  | 'previa'
  | 'nota';

export interface DefColuna {
  id: ColunaId;
  /** Nome inteiro, no menu Colunas e no title do cabeçalho. */
  rotulo: string;
  /** Cabeçalho mais curto, para a tabela caber na tela. */
  cabecalho?: string;
  /** "largo": aparece sozinha só em tela de 1600 px ou mais; "oculta": só quando ligada em Colunas. */
  padrao: 'sempre' | 'largo' | 'oculta';
  direita?: boolean;
  ordem?: ChaveOrdem;
}

export const COLUNAS: DefColuna[] = [
  { id: 'tipo', rotulo: 'Tipe', padrao: 'sempre' },
  { id: 'etiquetas', rotulo: 'Label', padrao: 'sempre' },
  { id: 'contrato', rotulo: 'Kontrak', padrao: 'sempre', ordem: 'contrato' },
  { id: 'uso', rotulo: 'Penggunaan kontrak', padrao: 'sempre', ordem: 'uso' },
  { id: 'atividade', rotulo: 'Aktivitas, 30 hari', padrao: 'sempre', ordem: 'atividade' },
  { id: 'entregas', rotulo: 'Pengiriman 30 hari', cabecalho: 'Pengiriman', padrao: 'sempre', direita: true, ordem: 'entregas' },
  { id: 'esperando', rotulo: 'Menunggu', padrao: 'sempre', direita: true, ordem: 'espera' },
  { id: 'ultima', rotulo: 'Pesan terakhir', padrao: 'sempre', direita: true, ordem: 'ultima' },
  { id: 'renovacao', rotulo: 'Perpanjangan', padrao: 'largo' },
  { id: 'msgsEntrega', rotulo: 'Pesan per pengiriman', padrao: 'largo', direita: true },
  { id: 'valorEntrega', rotulo: 'Nilai per pengiriman', padrao: 'largo', direita: true },
  { id: 'equipe', rotulo: 'Tim', padrao: 'largo' },
  { id: 'previa', rotulo: 'Cuplikan pesan', padrao: 'oculta' },
  { id: 'nota', rotulo: 'Catatan', padrao: 'oculta' },
];

/** Escolha feita no menu Colunas; null = o padrão de cada coluna. */
export type EscolhaColunas = Partial<Record<ColunaId, boolean>> | null;

export function colunaVisivel(c: DefColuna, escolha: EscolhaColunas, telaLarga: boolean): boolean {
  if (escolha && escolha[c.id] !== undefined) return Boolean(escolha[c.id]);
  return c.padrao === 'sempre' || (c.padrao === 'largo' && telaLarga);
}

/** Sem escolha, a coluna "largo" some só por CSS: o HTML do servidor e o do navegador batem. */
export function classeDaColuna(c: DefColuna, escolha: EscolhaColunas): string {
  return c.padrao === 'largo' && (!escolha || escolha[c.id] === undefined) ? 'max-[1599px]:hidden' : '';
}

/** Colunas que vão para o HTML: as "largo" do padrão entram e a classe as esconde em tela menor. */
export function colunasDoHtml(escolha: EscolhaColunas): DefColuna[] {
  return COLUNAS.filter((c) => (escolha && escolha[c.id] !== undefined ? escolha[c.id] : c.padrao !== 'oculta'));
}

/**
 * Liga ou desliga uma coluna a partir do que está na tela agora: a primeira escolha
 * fixa todas as colunas como estão, para nada mudar de lugar além da clicada.
 */
export function alternarColuna(
  escolha: EscolhaColunas,
  id: ColunaId,
  telaLarga: boolean,
): Partial<Record<ColunaId, boolean>> {
  const atual: Partial<Record<ColunaId, boolean>> = {};
  for (const c of COLUNAS) atual[c.id] = colunaVisivel(c, escolha, telaLarga);
  return { ...atual, [id]: !atual[id] };
}
