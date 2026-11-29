import { describe, expect, it } from 'vitest';
import { formatSyncCode, generateSyncCode, inviteUrl, isValidSyncCode, normalizeSyncCode } from './syncCode';

describe('syncCode', () => {
  it('generates formatted 20-char base32 codes that normalize and validate cleanly', () => {
    const code = generateSyncCode();
    expect(code).toMatch(/^[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}$/);
    const norm = normalizeSyncCode(code);
    expect(norm).toHaveLength(20);
    expect(isValidSyncCode(norm)).toBe(true);
    expect(formatSyncCode(norm)).toBe(code);
  });

  it('generates distinct codes', () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateSyncCode()));
    expect(codes.size).toBe(20);
  });

  it('normalizes whitespace, hyphens, and uppercase for generated codes', () => {
    const norm = normalizeSyncCode('  ABCD - EFGH - JKMN - PQRS - TVWX  ');
    expect(norm).toBe('abcdefghjkmnpqrstvwx');
    expect(isValidSyncCode(norm)).toBe(true);
    expect(formatSyncCode(norm)).toBe('abcd-efgh-jkmn-pqrs-tvwx');
  });

  it('accepts custom 16-64 char codes and rejects short or invalid ones', () => {
    expect(isValidSyncCode('my_custom_family_code_2026')).toBe(true);
    expect(formatSyncCode('my_custom_family_code_2026')).toBe('my_custom_family_code_2026');
    expect(isValidSyncCode('too-short')).toBe(false);
    expect(isValidSyncCode('has spaces in it 123456')).toBe(false);
    expect(isValidSyncCode('bad/slash/character/12345')).toBe(false);
  });

  it('builds a hash-fragment invite URL', () => {
    const url = inviteUrl('abcdefghjkmnpqrstvwx', 'https://example.github.io/gift-horse/');
    expect(url).toBe('https://example.github.io/gift-horse/#/join/abcd-efgh-jkmn-pqrs-tvwx');
  });
});
