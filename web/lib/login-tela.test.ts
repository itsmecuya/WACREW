import { describe, expect, it } from 'vitest';
import { erroDaVolta, mascararEmail, saudacaoDoMomento, textoDoErro } from './login-tela';

/** Hora de Brasília (UTC-3, sem horário de verão) num dia qualquer. */
const brt = (h: number, m = 0) => new Date(Date.UTC(2026, 9, 12, h + 3, m));

describe('saudacaoDoMomento', () => {
  it('bom dia das 5h ao meio-dia', () => {
    expect(saudacaoDoMomento(brt(5))).toBe('Selamat pagi');
    expect(saudacaoDoMomento(brt(11, 59))).toBe('Selamat pagi');
  });
  it('boa tarde do meio-dia às 18h', () => {
    expect(saudacaoDoMomento(brt(12))).toBe('Selamat siang');
    expect(saudacaoDoMomento(brt(17, 59))).toBe('Selamat siang');
  });
  it('boa noite das 18h às 5h, inclusive de madrugada', () => {
    expect(saudacaoDoMomento(brt(18))).toBe('Selamat malam');
    expect(saudacaoDoMomento(brt(23, 30))).toBe('Selamat malam');
    expect(saudacaoDoMomento(brt(2))).toBe('Selamat malam');
    expect(saudacaoDoMomento(brt(4, 59))).toBe('Selamat malam');
  });
  it('usa o horário de Brasília, não o do servidor', () => {
    // 14h em UTC são 11h em Brasília.
    expect(saudacaoDoMomento(new Date(Date.UTC(2026, 9, 12, 14, 0)))).toBe('Selamat pagi');
  });
});

describe('textoDoErro', () => {
  it('começa com maiúscula e termina com ponto', () => {
    expect(textoDoErro('usuário ou senha incorretos')).toBe('Usuário ou senha incorretos.');
  });
  it('não duplica a pontuação que já existe', () => {
    expect(textoDoErro('Corpo inválido.')).toBe('Corpo inválido.');
  });
  it('sem mensagem do servidor, explica o que fazer', () => {
    expect(textoDoErro(undefined)).toBe('Tidak dapat masuk. Silakan coba lagi.');
    expect(textoDoErro('   ')).toBe('Tidak dapat masuk. Silakan coba lagi.');
  });
});

describe('mascararEmail', () => {
  it('mostra o começo e o domínio', () => {
    expect(mascararEmail('nome.sobrenome@gmail.com')).toBe('no••••••••••••@gmail.com');
    expect(mascararEmail('ab@x.com')).toBe('a•@x.com');
  });
});

describe('erroDaVolta', () => {
  it('explica cada volta do Google que não abriu sessão', () => {
    expect(erroDaVolta('google_cancelado')).toMatch(/membatalkan/);
    expect(erroDaVolta('google_sem_acesso')).toMatch(/tidak memiliki akses/);
    expect(erroDaVolta('google_falhou')).toMatch(/coba lagi/);
    expect(erroDaVolta('google_indisponivel')).toMatch(/belum dikonfigurasi/);
  });
  it('código desconhecido ou ausente não mostra nada', () => {
    expect(erroDaVolta(undefined)).toBeNull();
    expect(erroDaVolta('<script>')).toBeNull();
  });
});
