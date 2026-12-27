import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { crc16, crc16Hex } from '../src/index.js';
import { utf8Bytes } from '../src/crc16.js';
import { referenceCrc } from './helpers.js';

declare const TextEncoder: { new (): { encode(input: string): Uint8Array } };

describe('crc16 (CRC-16/CCITT-FALSE)', () => {
  it('matches the standard check value', () => {
    expect(crc16('123456789')).toBe(0x29b1);
    expect(crc16Hex('123456789')).toBe('29B1');
  });

  it('returns the initial value for empty input', () => {
    expect(crc16('')).toBe(0xffff);
    expect(crc16(new Uint8Array())).toBe(0xffff);
  });

  it('matches other published vectors', () => {
    expect(crc16('A')).toBe(0xb915);
    expect(crc16(Uint8Array.from([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39]))).toBe(
      0x29b1,
    );
  });

  it('pads the hex form to four digits', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(crc16Hex(s)).toMatch(/^[0-9A-F]{4}$/);
      }),
    );
  });

  it('agrees with a bitwise reference implementation over Unicode text', () => {
    fc.assert(
      fc.property(fc.fullUnicodeString({ maxLength: 64 }), (s) => {
        expect(crc16Hex(s)).toBe(referenceCrc(s));
      }),
    );
  });

  it('validates the example payload from the EMV QRCPS specification', () => {
    // Example from EMV QR Code Specification for Payment Systems, Merchant-Presented
    // Mode, including UTF-8 text in the alternate language template.
    const payload =
      '00020101021229300012D156000000000510A93FO3230Q31280012D15600000001030812345678' +
      '520441115802CN5914BEST TRANSPORT6007BEIJING64200002ZH0104最佳运输0202北京' +
      '540523.7253031565502016233030412340603***0708A60086670902ME91320016A01122334499887707081234567863' +
      '04A13A';
    expect(crc16Hex(payload.slice(0, -4))).toBe('A13A');
  });
});

describe('utf8Bytes', () => {
  it('matches TextEncoder, including astral characters', () => {
    fc.assert(
      fc.property(fc.fullUnicodeString({ maxLength: 32 }), (s) => {
        expect(Array.from(utf8Bytes(s))).toEqual(Array.from(new TextEncoder().encode(s)));
      }),
    );
  });

  it('replaces lone surrogates with U+FFFD', () => {
    expect(Array.from(utf8Bytes('\ud800'))).toEqual([0xef, 0xbf, 0xbd]);
  });
});
