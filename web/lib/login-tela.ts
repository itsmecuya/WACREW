const HORA_BRT = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' });

/** Saudação do login pela hora de Brasília, seja qual for o fuso do servidor. */
export function saudacaoDoMomento(agora: Date): 'Selamat pagi' | 'Selamat siang' | 'Selamat malam' {
  const hora = Number(HORA_BRT.format(agora));
  if (hora >= 5 && hora < 12) return 'Selamat pagi';
  if (hora >= 12 && hora < 18) return 'Selamat siang';
  return 'Selamat malam';
}

/** Mensagem de erro do login como frase: maiúscula no começo e ponto no fim. */
export function textoDoErro(erro: string | null | undefined): string {
  const t = erro?.trim();
  if (!t) return 'Tidak dapat masuk. Silakan coba lagi.';
  const frase = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(frase) ? frase : `${frase}.`;
}

/** "nome@gmail.com" vira "no••@gmail.com" para mostrar na tela para onde o código foi. */
export function mascararEmail(email: string): string {
  const [local = '', dominio = ''] = email.split('@');
  const visivel = local.length <= 2 ? 1 : 2;
  return `${local.slice(0, visivel)}${'•'.repeat(Math.max(1, local.length - visivel))}@${dominio}`;
}

const ERROS_DA_VOLTA: Record<string, string> = {
  google_cancelado: 'Anda membatalkan proses masuk dengan Google.',
  google_sem_acesso: 'Akun Google ini tidak memiliki akses ke panel ini.',
  google_falhou: 'Tidak dapat masuk dengan Google. Silakan coba lagi.',
  google_indisponivel: 'Masuk dengan Google belum dikonfigurasi di panel ini.',
};

/** Frase para o ?erro= com que a volta do Google cai no login; código desconhecido não mostra nada. */
export function erroDaVolta(codigo: string | undefined): string | null {
  return (codigo && Object.hasOwn(ERROS_DA_VOLTA, codigo) && ERROS_DA_VOLTA[codigo]) || null;
}
