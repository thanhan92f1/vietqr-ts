import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  decode,
  encode,
  isPrintableAscii,
  sanitizeText,
  type EncodeOptions,
} from '../src/index.js';

const optionalText = (maxLength: number) => fc.option(fc.string({ maxLength }), { nil: undefined });

const options: fc.Arbitrary<EncodeOptions> = fc.record(
  {
    bin: fc.stringMatching(/^\d{6}$/),
    accountNumber: fc.stringMatching(/^[0-9A-Za-z]{1,19}$/),
    amount: fc.option(fc.integer({ min: 1, max: 9_999_999_999_999 }), { nil: undefined }),
    initiation: fc.option(fc.constantFrom('static' as const, 'dynamic' as const), {
      nil: undefined,
    }),
    merchantName: optionalText(25),
    merchantCity: optionalText(15),
    billNumber: optionalText(25),
    purpose: optionalText(25),
    referenceLabel: optionalText(25),
  },
  { requiredKeys: ['bin', 'accountNumber'] },
);

const expectedText = (value: string | undefined) =>
  value === undefined ? undefined : sanitizeText(value) || undefined;

describe('property: encode/decode round trip', () => {
  it('decodes every encoded payload back to its inputs with no issues', () => {
    fc.assert(
      fc.property(options, (opts) => {
        const payload = encode(opts);
        const { valid, data, issues } = decode(payload);
        expect(issues.filter((i) => i.severity !== 'info')).toEqual([]);
        expect(valid).toBe(true);
        expect(data.bin).toBe(opts.bin);
        expect(data.accountNumber).toBe(opts.accountNumber);
        expect(data.amountValue).toBe(opts.amount);
        expect(data.initiation).toBe(
          opts.initiation ?? (opts.amount === undefined ? 'static' : 'dynamic'),
        );
        expect(data.merchantName).toBe(expectedText(opts.merchantName));
        expect(data.merchantCity).toBe(expectedText(opts.merchantCity));
        expect(data.additionalData.billNumber).toBe(expectedText(opts.billNumber));
        expect(data.additionalData.purpose).toBe(expectedText(opts.purpose));
        expect(data.additionalData.referenceLabel).toBe(expectedText(opts.referenceLabel));
      }),
    );
  });

  it('always emits printable ASCII, whatever Unicode text it is given', () => {
    fc.assert(
      fc.property(
        fc.fullUnicodeString({ maxLength: 25 }),
        fc.fullUnicodeString({ maxLength: 15 }),
        (purpose, city) => {
          const payload = encode({
            bin: '970436',
            accountNumber: '0123456789',
            purpose,
            merchantCity: city,
          });
          expect(isPrintableAscii(payload)).toBe(true);
          expect(decode(payload).valid).toBe(true);
        },
      ),
    );
  });
});

describe('property: corruption is detected', () => {
  it('flags any single-character change before the checksum', () => {
    const printable = fc.integer({ min: 0x20, max: 0x7e }).map((c) => String.fromCharCode(c));
    fc.assert(
      fc.property(options, fc.nat(), printable, (opts, index, replacement) => {
        const payload = encode(opts);
        const at = index % (payload.length - 4);
        fc.pre(payload[at] !== replacement);
        const corrupted = payload.slice(0, at) + replacement + payload.slice(at + 1);
        expect(decode(corrupted).valid).toBe(false);
      }),
    );
  });

  it('never throws on arbitrary strings', () => {
    fc.assert(
      fc.property(fc.fullUnicodeString({ maxLength: 200 }), (input) => {
        const result = decode(input);
        expect(Array.isArray(result.issues)).toBe(true);
      }),
    );
  });

  it('never throws on arbitrary digit soup that looks like TLV', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9A-F]{0,120}$/), (input) => {
        expect(() => decode(input)).not.toThrow();
      }),
    );
  });
});
