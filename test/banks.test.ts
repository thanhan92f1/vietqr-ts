import { describe, expect, it } from 'vitest';
import { BANKS, findBank, findBankByShortName } from '../src/index.js';

describe('bank table', () => {
  it('has unique six-digit BINs and unique short names', () => {
    const bins = BANKS.map((b) => b.bin);
    expect(new Set(bins).size).toBe(bins.length);
    for (const bin of bins) {
      expect(bin).toMatch(/^\d{6}$/);
    }
    const names = BANKS.map((b) => b.shortName.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('is frozen', () => {
    expect(Object.isFrozen(BANKS)).toBe(true);
  });

  it('looks banks up by BIN and short name', () => {
    expect(findBank('970436')?.shortName).toBe('Vietcombank');
    expect(findBank('970418')?.shortName).toBe('BIDV');
    expect(findBank('000000')).toBeUndefined();
    expect(findBankByShortName(' techcombank ')?.bin).toBe('970407');
    expect(findBankByShortName('nope')).toBeUndefined();
  });
});
