import { describe, expect, it } from 'vitest';
import { dekripsiPayload, enkripsiPayload, samarkanRahasia } from './kredensial';

describe('kredensial AES-256-GCM at-rest encryption', () => {
  const keyHex = 'a'.repeat(64);
  const sample = { OPENROUTER_API_KEY: 'sk-or-v1-super-secret-value-123456' };

  it('keeps plaintext JSON when no master key is provided', () => {
    const encoded = enkripsiPayload(sample, '');
    expect(JSON.parse(encoded)).toEqual(sample);
    expect(dekripsiPayload(encoded, '')).toEqual(sample);
  });

  it('encrypts with AES-256-GCM envelope and decrypts cleanly with matching key', () => {
    const encoded = enkripsiPayload(sample, keyHex);
    expect(encoded).not.toContain('sk-or-v1-super-secret-value');
    const parsed = JSON.parse(encoded) as { __encrypted: string };
    expect(parsed.__encrypted).toBe('aes-256-gcm-v1');
    expect(dekripsiPayload(encoded, keyHex)).toEqual(sample);
  });

  it('refuses decryption when master key is missing or wrong', () => {
    const encoded = enkripsiPayload(sample, keyHex);
    expect(() => dekripsiPayload(encoded, '')).toThrow();
    expect(() => dekripsiPayload(encoded, 'b'.repeat(64))).toThrow();
  });

  it('transparently reads legacy plaintext JSON even when master key is set', () => {
    const legacy = JSON.stringify(sample);
    expect(dekripsiPayload(legacy, keyHex)).toEqual(sample);
  });

  it('masks secrets safely for UI display', () => {
    expect(samarkanRahasia('sk-or-v1-abcdef1234')).toBe('••••1234');
    expect(samarkanRahasia('short')).toBe('••••••••');
  });
});
