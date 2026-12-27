import { describe, expect, it } from 'vitest';
import { decode, encode, VietQRError, type EncodeOptions } from '../src/index.js';
import { withCrc } from './helpers.js';

function expectError(options: EncodeOptions, code: string, field: string): void {
  try {
    encode(options);
  } catch (err) {
    expect(err).toBeInstanceOf(VietQRError);
    expect((err as VietQRError).code).toBe(code);
    expect((err as VietQRError).field).toBe(field);
    return;
  }
  throw new Error(`expected encode() to throw ${code}`);
}

describe('encode', () => {
  it('builds a static account transfer code', () => {
    expect(encode({ bin: '970436', accountNumber: '0011001234567' })).toBe(
      withCrc(
        '000201' +
          '010211' +
          '3857' +
          '0010A000000727' +
          '0127' +
          '0006970436' +
          '0113' +
          '0011001234567' +
          '0208QRIBFTTA' +
          '5303704' +
          '5802VN',
      ),
    );
  });

  it('builds a dynamic code with amount, bill number and purpose', () => {
    const payload = encode({
      bin: '970422',
      accountNumber: 'VQRQ0001ABCD',
      amount: 250000,
      billNumber: 'HD2024',
      purpose: 'Thanh toán HĐ 2024',
    });
    expect(payload).toBe(
      withCrc(
        '000201' +
          '010212' +
          '3856' +
          '0010A000000727' +
          '0126' +
          '0006970422' +
          '0112VQRQ0001ABCD' +
          '0208QRIBFTTA' +
          '5303704' +
          '5406250000' +
          '5802VN' +
          '6232' +
          '0106HD2024' +
          '0818Thanh toan HD 2024',
      ),
    );
  });

  it('builds a card transfer code', () => {
    const payload = encode({
      bin: '970415',
      accountNumber: '9704151234567890',
      service: 'card',
    });
    expect(payload).toBe(
      withCrc(
        '000201010211' +
          '3860' +
          '0010A000000727' +
          '0130' +
          '0006970415' +
          '01169704151234567890' +
          '0208QRIBFTTC' +
          '53037045802VN',
      ),
    );
  });

  it('writes optional merchant fields in ID order', () => {
    const payload = encode({
      bin: '970436',
      accountNumber: '123',
      merchantCategoryCode: '5812',
      merchantName: 'Quán Phở Hà Nội',
      merchantCity: 'Hà Nội',
      referenceLabel: 'REF1',
      storeLabel: 'S1',
      customerLabel: 'C1',
      terminalLabel: 'T1',
      initiation: 'dynamic',
    });
    expect(payload).toContain('010212');
    expect(payload).toContain(
      '52045812530370458' + '02VN5915Quan Pho Ha Noi6006Ha Noi622603' + '02S10504REF10602C10702T1',
    );
  });

  it('accepts amounts as digit strings and allows a static code with an amount', () => {
    const payload = encode({
      bin: '970436',
      accountNumber: '1',
      amount: '9999999999999',
      initiation: 'static',
    });
    expect(payload).toContain('010211');
    expect(payload).toContain('54139999999999999');
  });

  it('omits text fields that are empty after sanitising', () => {
    const payload = encode({
      bin: '970436',
      accountNumber: '1',
      purpose: ' 🎉 ',
      merchantName: '',
    });
    const ids = decode(payload).data.fields.map((f) => f.id);
    expect(ids).toEqual(['00', '01', '38', '53', '58', '63']);
  });

  it('rejects invalid BINs', () => {
    expectError({ bin: '97043', accountNumber: '1' }, 'INVALID_BIN', 'bin');
    expectError({ bin: '97043A', accountNumber: '1' }, 'INVALID_BIN', 'bin');
  });

  it('rejects invalid account and card numbers', () => {
    expectError({ bin: '970436', accountNumber: '' }, 'INVALID_ACCOUNT', 'accountNumber');
    expectError({ bin: '970436', accountNumber: '0123 456' }, 'INVALID_ACCOUNT', 'accountNumber');
    expectError(
      { bin: '970436', accountNumber: '1'.repeat(20) },
      'INVALID_ACCOUNT',
      'accountNumber',
    );
    expectError(
      { bin: '970436', accountNumber: 'ABC123', service: 'card' },
      'INVALID_ACCOUNT',
      'accountNumber',
    );
  });

  it('rejects unknown services and initiation methods', () => {
    expectError(
      { bin: '970436', accountNumber: '1', service: 'wallet' as never },
      'INVALID_SERVICE',
      'service',
    );
    expectError(
      { bin: '970436', accountNumber: '1', initiation: 'once' as never },
      'INVALID_INITIATION',
      'initiation',
    );
  });

  it('rejects malformed amounts', () => {
    for (const amount of [0, -5, 1.5, Number.NaN, 1e13, '0', '012', '1.5', '1,000', ' 5']) {
      expectError({ bin: '970436', accountNumber: '1', amount }, 'INVALID_AMOUNT', 'amount');
    }
  });

  it('rejects malformed merchant category codes', () => {
    expectError(
      { bin: '970436', accountNumber: '1', merchantCategoryCode: '581' },
      'INVALID_MCC',
      'merchantCategoryCode',
    );
  });

  it('enforces EMV length limits', () => {
    expectError(
      { bin: '970436', accountNumber: '1', merchantName: 'x'.repeat(26) },
      'FIELD_TOO_LONG',
      'merchantName',
    );
    expectError(
      { bin: '970436', accountNumber: '1', merchantCity: 'x'.repeat(16) },
      'FIELD_TOO_LONG',
      'merchantCity',
    );
    expectError(
      { bin: '970436', accountNumber: '1', purpose: 'x'.repeat(26) },
      'FIELD_TOO_LONG',
      'purpose',
    );
  });

  it('allows longer additional data with relaxLengths but still caps the template', () => {
    const payload = encode({
      bin: '970436',
      accountNumber: '1',
      purpose: 'x'.repeat(60),
      relaxLengths: true,
    });
    expect(payload).toContain('6264' + '0860' + 'x'.repeat(60));
    expectError(
      {
        bin: '970436',
        accountNumber: '1',
        purpose: 'x'.repeat(60),
        billNumber: 'y'.repeat(40),
        relaxLengths: true,
      },
      'ADDITIONAL_DATA_TOO_LONG',
      'additionalData',
    );
  });

  it('rejects non-ASCII text when normalisation is disabled', () => {
    expectError(
      { bin: '970436', accountNumber: '1', purpose: 'Chuyển tiền', normalizeText: false },
      'INVALID_TEXT',
      'purpose',
    );
    expect(
      encode({ bin: '970436', accountNumber: '1', purpose: 'plain  text', normalizeText: false }),
    ).toContain('0811plain  text');
  });

  it('rejects non-string text fields', () => {
    expectError(
      { bin: '970436', accountNumber: '1', purpose: 42 as unknown as string },
      'INVALID_TEXT',
      'purpose',
    );
  });
});
