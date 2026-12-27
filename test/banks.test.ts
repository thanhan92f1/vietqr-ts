import { describe, expect, it } from 'vitest';
import {
  BANKS,
  BANKS_RETRIEVED_AT,
  BANKS_SOURCE,
  findBank,
  findBankByCode,
  findBankByShortName,
} from '../src/index.js';

describe('bank table consistency', () => {
  it('is not empty and records its source and date', () => {
    expect(BANKS.length).toBeGreaterThanOrEqual(30);
    expect(BANKS_SOURCE).toBe('https://api.vietqr.io/v2/banks');
    expect(BANKS_RETRIEVED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('has six-digit BINs without duplicates, in ascending order', () => {
    const bins = BANKS.map((b) => b.bin);
    for (const bin of bins) {
      expect(bin).toMatch(/^\d{6}$/);
    }
    expect(new Set(bins).size).toBe(bins.length);
    expect([...bins].sort()).toEqual(bins);
  });

  it('has a non-empty short name and name for every bank', () => {
    for (const bank of BANKS) {
      expect(bank.shortName.trim()).not.toBe('');
      expect(bank.name.trim()).not.toBe('');
      expect(bank.shortName).toBe(bank.shortName.trim());
      expect(typeof bank.code).toBe('string');
      expect(bank.swiftCode === null || typeof bank.swiftCode === 'string').toBe(true);
    }
  });

  it('has unique short names, ignoring case', () => {
    const names = BANKS.map((b) => b.shortName.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('is frozen', () => {
    expect(Object.isFrozen(BANKS)).toBe(true);
    expect(Object.isFrozen(BANKS[0])).toBe(true);
  });
});

describe('bank lookups', () => {
  it('finds banks by BIN', () => {
    expect(findBank('970436')?.shortName).toBe('Vietcombank');
    expect(findBank('970418')?.shortName).toBe('BIDV');
    expect(findBank('000000')).toBeUndefined();
  });

  it('finds banks by short name and by code, ignoring case and spaces', () => {
    expect(findBankByShortName(' techcombank ')?.bin).toBe('970407');
    expect(findBankByShortName('nope')).toBeUndefined();
    expect(findBankByCode('vcb')?.bin).toBe('970436');
    expect(findBankByCode('nope')).toBeUndefined();
  });
});
