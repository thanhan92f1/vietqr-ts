import { describe, expect, it } from 'vitest';
import { decode, encode, validate, type Issue } from '../src/index.js';
import { body, napas, obj, withCrc } from './helpers.js';

const codes = (issues: Issue[]) => issues.map((i) => i.code);
const errors = (issues: Issue[]) => issues.filter((i) => i.severity === 'error').map((i) => i.code);

describe('decode: well-formed payloads', () => {
  it('reads a static account transfer', () => {
    const result = decode(withCrc(body()));
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.data).toMatchObject({
      payloadFormatIndicator: '01',
      pointOfInitiation: '11',
      initiation: 'static',
      merchantAccountTemplateId: '38',
      guid: 'A000000727',
      bin: '970436',
      accountNumber: '0011001234567',
      serviceCode: 'QRIBFTTA',
      service: 'account',
      currency: '704',
      countryCode: 'VN',
      additionalData: {},
    });
    expect(result.data.bank?.shortName).toBe('Vietcombank');
    expect(result.data.amount).toBeUndefined();
  });

  it('reads a dynamic transfer with merchant and additional data', () => {
    const payload = withCrc(
      body({
        poi: '12',
        template: napas('970415', '9704151234567890', 'QRIBFTTC'),
        tail:
          obj('59', 'NGUYEN VAN A') +
          obj('60', 'HA NOI') +
          obj('61', '100000') +
          obj(
            '62',
            obj('01', 'INV-1') +
              obj('02', '0900000000') +
              obj('03', 'STORE') +
              obj('04', 'LOYAL') +
              obj('05', 'REF') +
              obj('06', 'CUST') +
              obj('07', 'T01') +
              obj('08', 'Chuyen tien') +
              obj('09', 'ME'),
          ),
      }).replace('5303704', '52045812' + '5303704' + '5406120000'),
    );
    const result = decode(payload);
    expect(errors(result.issues)).toEqual([]);
    expect(result.data).toMatchObject({
      initiation: 'dynamic',
      service: 'card',
      bin: '970415',
      accountNumber: '9704151234567890',
      merchantCategoryCode: '5812',
      amount: '120000',
      amountValue: 120000,
      merchantName: 'NGUYEN VAN A',
      merchantCity: 'HA NOI',
      postalCode: '100000',
      additionalData: {
        billNumber: 'INV-1',
        mobileNumber: '0900000000',
        storeLabel: 'STORE',
        loyaltyNumber: 'LOYAL',
        referenceLabel: 'REF',
        customerLabel: 'CUST',
        terminalLabel: 'T01',
        purpose: 'Chuyen tien',
        consumerDataRequest: 'ME',
      },
    });
    expect(result.data.crc).toBe(payload.slice(-4));
  });

  it('round-trips the output of encode()', () => {
    const payload = encode({
      bin: '970422',
      accountNumber: '0123456789',
      amount: 99000,
      purpose: 'Đóng học phí',
    });
    const result = decode(payload);
    expect(result.valid).toBe(true);
    expect(result.data.additionalData.purpose).toBe('Dong hoc phi');
    expect(validate(payload)).toEqual({ valid: true, issues: [] });
  });

  it('keeps proprietary fields in the TLV tree', () => {
    const payload = withCrc(body({ tail: obj('80', obj('00', 'example.test') + obj('01', 'X')) }));
    const result = decode(payload);
    expect(result.valid).toBe(true);
    const custom = result.data.fields.find((f) => f.id === '80');
    expect(custom?.children?.map((c) => c.value)).toEqual(['example.test', 'X']);
  });

  it('accepts surrounding whitespace with a warning', () => {
    const result = decode(`  ${withCrc(body())}\r\n`);
    expect(result.valid).toBe(true);
    expect(codes(result.issues)).toEqual(['SURROUNDING_WHITESPACE']);
  });

  it('accepts a lower-case CRC with a warning', () => {
    for (let i = 0; i < 50; i++) {
      const payload = withCrc(body({ tail: obj('62', obj('08', `note ${i}`)) }));
      const lower = payload.slice(0, -4) + payload.slice(-4).toLowerCase();
      if (lower === payload) {
        continue;
      }
      const result = decode(lower);
      expect(result.valid).toBe(true);
      expect(codes(result.issues)).toEqual(['CRC_LOWERCASE']);
      return;
    }
    throw new Error('no CRC with hex letters found');
  });

  it('reads the EMV QRCPS specification example, flagging it as non-VietQR', () => {
    const payload =
      '00020101021229300012D156000000000510A93FO3230Q31280012D15600000001030812345678' +
      '520441115802CN5914BEST TRANSPORT6007BEIJING64200002ZH0104最佳运输0202北京' +
      '540523.7253031565502016233030412340603***0708A60086670902ME91320016A01122334499887707081234567863' +
      '04A13A';
    const result = decode(payload);
    expect(codes(result.issues)).not.toContain('CRC_MISMATCH');
    expect(codes(result.issues)).not.toContain('MALFORMED_TLV');
    expect(errors(result.issues)).toEqual([
      'MISSING_NAPAS_ACCOUNT',
      'UNSUPPORTED_CURRENCY',
      'AMOUNT_HAS_DECIMALS',
      'INVALID_COUNTRY',
    ]);
    expect(result.data.merchantName).toBe('BEST TRANSPORT');
    expect(result.data.amount).toBe('23.72');
    const alt = result.data.fields.find((f) => f.id === '64');
    expect(alt?.children?.map((c) => c.value)).toEqual(['ZH', '最佳运输', '北京']);
    expect(result.data.additionalData.consumerDataRequest).toBe('ME');
  });
});

describe('decode: malformed input', () => {
  it('rejects non-string input', () => {
    expect(() => decode(42 as unknown as string)).toThrow(TypeError);
  });

  it.each<[string, string[]]>([
    ['', ['EMPTY']],
    ['   ', ['SURROUNDING_WHITESPACE', 'EMPTY']],
  ])('reports empty input %j', (input, expected) => {
    expect(codes(decode(input).issues)).toEqual(expected);
  });

  it.each([['hello'], ['0002'], ['00AB01'], ['0002010102'], ['https://example.com/pay?amount=1']])(
    'reports broken TLV in %j',
    (input) => {
      const result = decode(input);
      expect(result.valid).toBe(false);
      expect(codes(result.issues)).toContain('MALFORMED_TLV');
      expect(codes(result.issues)).toContain('MISSING_CRC');
    },
  );

  it('still verifies the CRC when an inner part is unparseable', () => {
    const payload = withCrc(body() + '99');
    const result = decode(payload);
    expect(codes(result.issues)).toContain('MALFORMED_TLV');
    expect(codes(result.issues)).not.toContain('CRC_MISMATCH');
  });

  it('detects a changed character', () => {
    const payload = withCrc(body());
    const tampered = payload.replace('0011001234567', '0011001234568');
    const result = decode(tampered);
    expect(errors(result.issues)).toEqual(['CRC_MISMATCH']);
    expect(result.issues[0].message).toContain(payload.slice(-4));
  });

  it('reports a missing CRC', () => {
    expect(errors(decode(body()).issues)).toEqual(['MISSING_CRC']);
  });

  it('reports a CRC that is not last', () => {
    const withoutCountry = body().replace('5802VN', '');
    const payload = withCrc(withoutCountry) + '5802VN';
    expect(errors(decode(payload).issues)).toContain('CRC_NOT_LAST');
    expect(errors(decode(payload).issues)).not.toContain('INVALID_CRC_FORMAT');
  });

  it('reports a CRC with the wrong shape', () => {
    expect(errors(decode(body() + '6304XYZW').issues)).toEqual(['INVALID_CRC_FORMAT']);
    expect(errors(decode(body() + '6303ABC').issues)).toEqual(['INVALID_CRC_FORMAT']);
  });

  it('reports a CRC-like tail that is part of another value', () => {
    const payload = withCrc(body());
    const hidden = body() + obj('62', obj('08', 'x' + payload.slice(-8)));
    expect(codes(decode(hidden).issues)).toContain('MISSING_CRC');
  });

  it('checks the payload format indicator', () => {
    expect(errors(decode(withCrc(body().replace('000201', ''))).issues)).toEqual([
      'MISSING_PAYLOAD_FORMAT',
    ]);
    expect(errors(decode(withCrc(body().replace('000201', '000202'))).issues)).toEqual([
      'INVALID_PAYLOAD_FORMAT',
    ]);
    const moved = body().replace('000201010211', '010211000201');
    expect(errors(decode(withCrc(moved)).issues)).toEqual(['PAYLOAD_FORMAT_NOT_FIRST']);
  });

  it('checks the point of initiation', () => {
    expect(errors(decode(withCrc(body({ poi: '13' }))).issues)).toEqual([
      'INVALID_POINT_OF_INITIATION',
    ]);
    const noPoi = decode(withCrc(body().replace('010211', '')));
    expect(noPoi.valid).toBe(true);
    expect(codes(noPoi.issues)).toEqual(['MISSING_POINT_OF_INITIATION']);
  });

  it('flags duplicate data objects', () => {
    const result = decode(withCrc(body({ tail: '5802VN' })));
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: 'DUPLICATE_FIELD', path: '58' }),
    );
  });

  it('checks the NAPAS account template', () => {
    const missing = withCrc(body().replace(/38\d\d.*?QRIBFTTA/, ''));
    expect(errors(decode(missing).issues)).toEqual(['MISSING_NAPAS_ACCOUNT']);

    const wrongGuid = napas('970436', '1').replace('A000000727', 'A000000999');
    expect(errors(decode(withCrc(body({ template: wrongGuid }))).issues)).toEqual([
      'NAPAS_GUID_MISMATCH',
    ]);

    expect(errors(decode(withCrc(body({ template: 'abc' }))).issues)).toEqual([
      'MALFORMED_TEMPLATE',
    ]);

    const noService = obj('00', 'A000000727') + obj('01', obj('00', '970436') + obj('01', '1'));
    expect(errors(decode(withCrc(body({ template: noService }))).issues)).toEqual([
      'MISSING_SERVICE_CODE',
    ]);

    const noBeneficiary = obj('00', 'A000000727') + obj('02', 'QRIBFTTA');
    expect(errors(decode(withCrc(body({ template: noBeneficiary }))).issues)).toEqual([
      'MISSING_BENEFICIARY',
    ]);

    const brokenBeneficiary = obj('00', 'A000000727') + obj('01', 'xyz') + obj('02', 'QRIBFTTA');
    expect(errors(decode(withCrc(body({ template: brokenBeneficiary }))).issues)).toEqual([
      'MALFORMED_TEMPLATE',
    ]);

    const noBin = obj('00', 'A000000727') + obj('01', obj('01', '1')) + obj('02', 'QRIBFTTA');
    expect(errors(decode(withCrc(body({ template: noBin }))).issues)).toEqual(['MISSING_BIN']);

    const noAccount =
      obj('00', 'A000000727') + obj('01', obj('00', '970436')) + obj('02', 'QRIBFTTA');
    expect(errors(decode(withCrc(body({ template: noAccount }))).issues)).toEqual([
      'MISSING_ACCOUNT',
    ]);
  });

  it('checks the BIN and account number', () => {
    expect(errors(decode(withCrc(body({ template: napas('97043', '1') }))).issues)).toEqual([
      'INVALID_BIN',
    ]);
    expect(errors(decode(withCrc(body({ template: napas('970436', '12-34') }))).issues)).toEqual([
      'INVALID_ACCOUNT',
    ]);
    expect(
      errors(decode(withCrc(body({ template: napas('970436', '1'.repeat(20)) }))).issues),
    ).toEqual(['INVALID_ACCOUNT']);
    expect(
      errors(decode(withCrc(body({ template: napas('970436', 'AB12', 'QRIBFTTC') }))).issues),
    ).toEqual(['INVALID_CARD_NUMBER']);
  });

  it('treats unknown BINs and service codes as non-fatal', () => {
    const unknownBin = decode(withCrc(body({ template: napas('999999', '1') })));
    expect(unknownBin.valid).toBe(true);
    expect(unknownBin.issues).toEqual([
      expect.objectContaining({ severity: 'info', code: 'UNKNOWN_BIN', path: '38.01.00' }),
    ]);
    expect(unknownBin.data.bank).toBeUndefined();

    const push = decode(withCrc(body({ template: napas('970436', 'MERCHANT01', 'QRPUSH') })));
    expect(push.valid).toBe(true);
    expect(codes(push.issues)).toEqual(['UNSUPPORTED_SERVICE_CODE']);
    expect(push.data.serviceCode).toBe('QRPUSH');
    expect(push.data.service).toBeUndefined();
  });

  it('finds NAPAS account data outside ID 38 with a warning', () => {
    const payload = withCrc(body().replace('0002010102113857', '0002010102112757'));
    const result = decode(payload);
    expect(result.valid).toBe(true);
    expect(codes(result.issues)).toEqual(['NAPAS_TEMPLATE_UNEXPECTED_ID']);
    expect(result.data.merchantAccountTemplateId).toBe('27');
  });

  it('checks currency, amount, MCC and country', () => {
    expect(errors(decode(withCrc(body().replace('5303704', ''))).issues)).toEqual([
      'MISSING_CURRENCY',
    ]);
    expect(errors(decode(withCrc(body().replace('5303704', '5303840'))).issues)).toEqual([
      'UNSUPPORTED_CURRENCY',
    ]);
    expect(errors(decode(withCrc(body().replace('5802VN', ''))).issues)).toEqual([
      'MISSING_COUNTRY',
    ]);
    expect(errors(decode(withCrc(body().replace('5802VN', '5802US'))).issues)).toEqual([
      'INVALID_COUNTRY',
    ]);
    const withMcc = (mcc: string) => withCrc(body().replace('5303704', obj('52', mcc) + '5303704'));
    expect(errors(decode(withMcc('58A2')).issues)).toEqual(['INVALID_MCC']);

    const withAmount = (amount: string) => decode(withCrc(body({ tail: obj('54', amount) })));
    expect(errors(withAmount('12.50').issues)).toEqual(['AMOUNT_HAS_DECIMALS']);
    expect(errors(withAmount('1,000').issues)).toEqual(['INVALID_AMOUNT']);
    expect(errors(withAmount('12345678901234').issues)).toEqual(['INVALID_AMOUNT']);
    const zeros = withAmount('1000.00');
    expect(zeros.valid).toBe(true);
    expect(codes(zeros.issues)).toEqual(['AMOUNT_HAS_DECIMALS']);
    expect(zeros.data.amountValue).toBe(1000);
    const zero = withAmount('0');
    expect(codes(zero.issues)).toEqual(['AMOUNT_ZERO']);
  });

  it('warns about over-long and non-ASCII text', () => {
    const result = decode(
      withCrc(
        body({
          tail:
            obj('59', 'Cửa hàng Hoa Mai Số Một ABC') +
            obj('60', 'THANH PHO HO CHI MINH') +
            obj('62', obj('08', 'y'.repeat(30))),
        }),
      ),
    );
    expect(result.valid).toBe(true);
    expect(codes(result.issues)).toEqual([
      'NON_ASCII',
      'MERCHANT_NAME_TOO_LONG',
      'MERCHANT_CITY_TOO_LONG',
      'ADDITIONAL_FIELD_TOO_LONG',
    ]);
  });

  it('reports malformed additional data and other templates', () => {
    expect(errors(decode(withCrc(body({ tail: obj('62', 'abcde') }))).issues)).toEqual([
      'MALFORMED_TEMPLATE',
    ]);
    const other = decode(withCrc(body({ tail: obj('85', 'not-tlv') })));
    expect(other.valid).toBe(true);
    expect(codes(other.issues)).toEqual(['MALFORMED_TEMPLATE']);
    const dup = decode(withCrc(body({ tail: obj('62', obj('08', 'a') + obj('08', 'b')) })));
    expect(errors(dup.issues)).toEqual(['DUPLICATE_FIELD']);
  });

  it('notes reserved IDs', () => {
    const result = decode(withCrc(body({ tail: obj('70', 'x') })));
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([
      expect.objectContaining({ severity: 'info', code: 'RESERVED_FIELD' }),
    ]);
  });
});
