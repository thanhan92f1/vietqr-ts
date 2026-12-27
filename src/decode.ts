import { findBank } from './banks.js';
import {
  ADDITIONAL_DATA_IDS,
  COUNTRY_VN,
  CURRENCY_VND,
  INITIATION_DYNAMIC,
  INITIATION_STATIC,
  MAX_ACCOUNT_NUMBER,
  MAX_ADDITIONAL_FIELD,
  MAX_MERCHANT_CITY,
  MAX_MERCHANT_NAME,
  NAPAS_GUID,
  NAPAS_TEMPLATE_ID,
  SERVICE_ACCOUNT,
  SERVICE_CARD,
  type AdditionalDataKey,
} from './constants.js';
import { crc16Hex } from './crc16.js';
import { isPrintableAscii } from './text.js';
import { findField, parseTemplate, parseTlv, type TlvField } from './tlv.js';
import type {
  DecodeResult,
  Issue,
  IssueCode,
  IssueSeverity,
  ValidationResult,
  VietQRData,
} from './types.js';

const ADDITIONAL_KEYS = Object.keys(ADDITIONAL_DATA_IDS) as AdditionalDataKey[];

/** Top-level IDs whose values are templates per EMV QRCPS. */
function isTemplateId(id: string): boolean {
  const n = Number(id);
  return (n >= 26 && n <= 51) || n === 62 || n === 64 || n >= 80;
}

class IssueList {
  readonly items: Issue[] = [];

  add(severity: IssueSeverity, code: IssueCode, message: string, path?: string): void {
    this.items.push(
      path === undefined ? { severity, code, message } : { severity, code, message, path },
    );
  }
}

/**
 * Parses a VietQR / EMV QR payload and checks it against the EMV QRCPS-MPM
 * rules and the NAPAS 247 profile. Never throws for string input: problems are
 * reported in `issues` and whatever could be read is returned in `data`.
 */
export function decode(input: string): DecodeResult {
  if (typeof input !== 'string') {
    throw new TypeError('decode() expects a string');
  }
  const issues = new IssueList();
  const data: VietQRData = { additionalData: {}, fields: [] };
  const done = (): DecodeResult => ({
    valid: !issues.items.some((i) => i.severity === 'error'),
    data,
    issues: issues.items,
  });

  const text = input.trim();
  if (text !== input) {
    issues.add('warning', 'SURROUNDING_WHITESPACE', 'leading or trailing whitespace was ignored');
  }
  if (text === '') {
    issues.add('error', 'EMPTY', 'the payload is empty');
    return done();
  }

  const chars = Array.from(text);
  const parsed = parseTlv(chars);
  data.fields = parsed.fields;
  if (parsed.error) {
    issues.add(
      'error',
      'MALFORMED_TLV',
      `${parsed.error.message} (at character ${parsed.error.offset})`,
    );
  }

  checkCrc(text, parsed.fields, parsed.error !== undefined, data, issues);
  checkDuplicates(parsed.fields, '', issues);

  for (const field of parsed.fields) {
    if (field.id !== '64' && !isPrintableAscii(field.value)) {
      issues.add(
        'warning',
        'NON_ASCII',
        `ID ${field.id} contains characters outside printable ASCII`,
        field.id,
      );
    }
    const n = Number(field.id);
    if (n >= 65 && n <= 79) {
      issues.add(
        'info',
        'RESERVED_FIELD',
        `ID ${field.id} is reserved for future use by EMVCo`,
        field.id,
      );
    }
    if (isTemplateId(field.id)) {
      const result = parseTemplate(field);
      if (result.error && field.id !== NAPAS_TEMPLATE_ID && field.id !== '62') {
        issues.add(
          'warning',
          'MALFORMED_TEMPLATE',
          `template ${field.id} is not valid TLV: ${result.error.message}`,
          field.id,
        );
      }
    }
  }

  checkPayloadFormat(parsed.fields, data, issues);
  checkInitiation(parsed.fields, data, issues);
  checkMerchantAccount(parsed.fields, data, issues);
  checkTransaction(parsed.fields, data, issues);
  checkMerchant(parsed.fields, data, issues);
  checkAdditionalData(parsed.fields, data, issues);

  return done();
}

/** Like {@link decode} but returns only the verdict and the issues. */
export function validate(input: string): ValidationResult {
  const { valid, issues } = decode(input);
  return { valid, issues };
}

function checkCrc(
  text: string,
  fields: readonly TlvField[],
  malformed: boolean,
  data: VietQRData,
  issues: IssueList,
): void {
  const crcIndex = fields.findIndex((f) => f.id === '63');
  const crcField = crcIndex === -1 ? undefined : fields[crcIndex];
  if (crcField && crcIndex !== fields.length - 1) {
    issues.add('error', 'CRC_NOT_LAST', 'the CRC (ID 63) must be the last data object', '63');
  }

  const tail = /6304([0-9A-Fa-f]{4})$/.exec(text);
  if (!tail) {
    if (crcField) {
      data.crc = crcField.value;
      if (/^[0-9A-Fa-f]{4}$/.test(crcField.value)) {
        return; // well-formed but misplaced: CRC_NOT_LAST already reported
      }
      issues.add(
        'error',
        'INVALID_CRC_FORMAT',
        'the CRC (ID 63) must be four hexadecimal digits',
        '63',
      );
    } else if (!malformed) {
      issues.add('error', 'MISSING_CRC', 'the payload has no CRC (ID 63)');
    } else {
      issues.add('error', 'MISSING_CRC', 'the payload does not end with a CRC (ID 63)');
    }
    return;
  }

  const found = tail[1];
  data.crc = found;
  const expected = crc16Hex(text.slice(0, text.length - 4));
  if (found.toUpperCase() !== expected) {
    issues.add(
      'error',
      'CRC_MISMATCH',
      `CRC is ${found} but the payload hashes to ${expected}`,
      '63',
    );
  } else if (found !== expected) {
    issues.add('warning', 'CRC_LOWERCASE', 'CRC hex digits should be upper case', '63');
  }
  if (!malformed && crcIndex === -1) {
    issues.add('error', 'MISSING_CRC', 'the payload ends like a CRC but ID 63 was not parsed');
  }
}

function checkDuplicates(fields: readonly TlvField[], prefix: string, issues: IssueList): void {
  const seen = new Set<string>();
  for (const field of fields) {
    if (seen.has(field.id)) {
      issues.add(
        'error',
        'DUPLICATE_FIELD',
        `ID ${field.id} appears more than once`,
        prefix + field.id,
      );
    }
    seen.add(field.id);
  }
}

function checkPayloadFormat(
  fields: readonly TlvField[],
  data: VietQRData,
  issues: IssueList,
): void {
  const field = findField(fields, '00');
  if (!field) {
    issues.add(
      'error',
      'MISSING_PAYLOAD_FORMAT',
      'the payload format indicator (ID 00) is missing',
    );
    return;
  }
  data.payloadFormatIndicator = field.value;
  if (fields[0] !== field) {
    issues.add(
      'error',
      'PAYLOAD_FORMAT_NOT_FIRST',
      'the payload format indicator (ID 00) must be the first data object',
      '00',
    );
  }
  if (field.value !== '01') {
    issues.add(
      'error',
      'INVALID_PAYLOAD_FORMAT',
      `payload format indicator must be "01", got "${field.value}"`,
      '00',
    );
  }
}

function checkInitiation(fields: readonly TlvField[], data: VietQRData, issues: IssueList): void {
  const field = findField(fields, '01');
  if (!field) {
    issues.add(
      'warning',
      'MISSING_POINT_OF_INITIATION',
      'the point of initiation method (ID 01) is missing; NAPAS requires it',
    );
    return;
  }
  data.pointOfInitiation = field.value;
  if (field.value === INITIATION_STATIC) {
    data.initiation = 'static';
  } else if (field.value === INITIATION_DYNAMIC) {
    data.initiation = 'dynamic';
  } else {
    issues.add(
      'error',
      'INVALID_POINT_OF_INITIATION',
      `point of initiation must be "11" or "12", got "${field.value}"`,
      '01',
    );
  }
}

function guidOf(field: TlvField): string | undefined {
  return field.children ? findField(field.children, '00')?.value : undefined;
}

function checkMerchantAccount(
  fields: readonly TlvField[],
  data: VietQRData,
  issues: IssueList,
): void {
  const candidates = fields.filter((f) => {
    const n = Number(f.id);
    return n >= 26 && n <= 51;
  });
  let template = candidates.find((f) => guidOf(f)?.toUpperCase() === NAPAS_GUID);

  if (!template) {
    const napas = findField(fields, NAPAS_TEMPLATE_ID);
    if (!napas) {
      issues.add(
        'error',
        'MISSING_NAPAS_ACCOUNT',
        `no merchant account template with GUID ${NAPAS_GUID} (expected in ID ${NAPAS_TEMPLATE_ID})`,
      );
      return;
    }
    if (!napas.children) {
      issues.add(
        'error',
        'MALFORMED_TEMPLATE',
        `template ${NAPAS_TEMPLATE_ID} is not valid TLV`,
        NAPAS_TEMPLATE_ID,
      );
      return;
    }
    issues.add(
      'error',
      'NAPAS_GUID_MISMATCH',
      `template ${NAPAS_TEMPLATE_ID} GUID must be ${NAPAS_GUID}, got "${guidOf(napas) ?? ''}"`,
      `${NAPAS_TEMPLATE_ID}.00`,
    );
    template = napas;
  } else if (template.id !== NAPAS_TEMPLATE_ID) {
    issues.add(
      'warning',
      'NAPAS_TEMPLATE_UNEXPECTED_ID',
      `NAPAS account data found in ID ${template.id}; VietQR uses ID ${NAPAS_TEMPLATE_ID}`,
      template.id,
    );
  }

  const id = template.id;
  const children = template.children ?? [];
  data.merchantAccountTemplateId = id;
  data.guid = guidOf(template);
  checkDuplicates(children, `${id}.`, issues);

  const service = findField(children, '02');
  if (!service) {
    issues.add(
      'error',
      'MISSING_SERVICE_CODE',
      'the service code (sub-field 02) is missing',
      `${id}.02`,
    );
  } else {
    data.serviceCode = service.value;
    if (service.value === SERVICE_ACCOUNT) {
      data.service = 'account';
    } else if (service.value === SERVICE_CARD) {
      data.service = 'card';
    } else {
      issues.add(
        'warning',
        'UNSUPPORTED_SERVICE_CODE',
        `service code "${service.value}" is not ${SERVICE_ACCOUNT} or ${SERVICE_CARD}`,
        `${id}.02`,
      );
    }
  }

  const beneficiary = findField(children, '01');
  if (!beneficiary) {
    issues.add(
      'error',
      'MISSING_BENEFICIARY',
      'the beneficiary organisation (sub-field 01) is missing',
      `${id}.01`,
    );
    return;
  }
  const inner = parseTemplate(beneficiary);
  if (inner.error) {
    issues.add(
      'error',
      'MALFORMED_TEMPLATE',
      `sub-field 01 is not valid TLV: ${inner.error.message}`,
      `${id}.01`,
    );
    return;
  }
  checkDuplicates(inner.fields, `${id}.01.`, issues);

  const bin = findField(inner.fields, '00');
  if (!bin) {
    issues.add('error', 'MISSING_BIN', 'the acquirer ID / bank BIN is missing', `${id}.01.00`);
  } else {
    data.bin = bin.value;
    if (!/^\d{6}$/.test(bin.value)) {
      issues.add(
        'error',
        'INVALID_BIN',
        `bank BIN must be 6 digits, got "${bin.value}"`,
        `${id}.01.00`,
      );
    } else {
      data.bank = findBank(bin.value);
      if (!data.bank) {
        issues.add(
          'info',
          'UNKNOWN_BIN',
          `BIN ${bin.value} is not in the bundled bank table`,
          `${id}.01.00`,
        );
      }
    }
  }

  const account = findField(inner.fields, '01');
  if (!account) {
    issues.add('error', 'MISSING_ACCOUNT', 'the account or card number is missing', `${id}.01.01`);
    return;
  }
  data.accountNumber = account.value;
  if (!/^[0-9A-Za-z]+$/.test(account.value) || account.value.length > MAX_ACCOUNT_NUMBER) {
    issues.add(
      'error',
      'INVALID_ACCOUNT',
      `account number must be 1 to ${MAX_ACCOUNT_NUMBER} letters or digits`,
      `${id}.01.01`,
    );
  } else if (data.service === 'card' && !/^\d+$/.test(account.value)) {
    issues.add('error', 'INVALID_CARD_NUMBER', 'card numbers must be digits only', `${id}.01.01`);
  }
}

const AMOUNT_PATTERN = /^\d+(\.\d*)?$/;

function checkTransaction(fields: readonly TlvField[], data: VietQRData, issues: IssueList): void {
  const mcc = findField(fields, '52');
  if (mcc) {
    data.merchantCategoryCode = mcc.value;
    if (!/^\d{4}$/.test(mcc.value)) {
      issues.add('error', 'INVALID_MCC', 'merchant category code must be 4 digits', '52');
    }
  }

  const currency = findField(fields, '53');
  if (!currency) {
    issues.add('error', 'MISSING_CURRENCY', 'the transaction currency (ID 53) is missing');
  } else {
    data.currency = currency.value;
    if (currency.value !== CURRENCY_VND) {
      issues.add(
        'error',
        'UNSUPPORTED_CURRENCY',
        `VietQR uses currency ${CURRENCY_VND} (VND), got "${currency.value}"`,
        '53',
      );
    }
  }

  const amount = findField(fields, '54');
  if (amount) {
    data.amount = amount.value;
    if (amount.value.length > 13 || !AMOUNT_PATTERN.test(amount.value)) {
      issues.add(
        'error',
        'INVALID_AMOUNT',
        `amount must be at most 13 characters of digits with an optional ".", got "${amount.value}"`,
        '54',
      );
    } else {
      const fraction = amount.value.split('.')[1] ?? '';
      data.amountValue = Number(amount.value);
      if (/[1-9]/.test(fraction)) {
        issues.add(
          'error',
          'AMOUNT_HAS_DECIMALS',
          'VND has no minor unit; the amount must be a whole number',
          '54',
        );
      } else if (amount.value.includes('.')) {
        issues.add(
          'warning',
          'AMOUNT_HAS_DECIMALS',
          'VND amounts should not carry a decimal point',
          '54',
        );
      }
      if (data.amountValue === 0) {
        issues.add('warning', 'AMOUNT_ZERO', 'the amount is zero', '54');
      }
    }
  }
}

function checkMerchant(fields: readonly TlvField[], data: VietQRData, issues: IssueList): void {
  const country = findField(fields, '58');
  if (!country) {
    issues.add('error', 'MISSING_COUNTRY', 'the country code (ID 58) is missing');
  } else {
    data.countryCode = country.value;
    if (country.value !== COUNTRY_VN) {
      issues.add(
        'error',
        'INVALID_COUNTRY',
        `VietQR uses country code ${COUNTRY_VN}, got "${country.value}"`,
        '58',
      );
    }
  }

  const name = findField(fields, '59');
  if (name) {
    data.merchantName = name.value;
    if (Array.from(name.value).length > MAX_MERCHANT_NAME) {
      issues.add(
        'warning',
        'MERCHANT_NAME_TOO_LONG',
        `merchant name exceeds the EMV limit of ${MAX_MERCHANT_NAME} characters`,
        '59',
      );
    }
  }

  const city = findField(fields, '60');
  if (city) {
    data.merchantCity = city.value;
    if (Array.from(city.value).length > MAX_MERCHANT_CITY) {
      issues.add(
        'warning',
        'MERCHANT_CITY_TOO_LONG',
        `merchant city exceeds the EMV limit of ${MAX_MERCHANT_CITY} characters`,
        '60',
      );
    }
  }

  const postal = findField(fields, '61');
  if (postal) {
    data.postalCode = postal.value;
  }
}

function checkAdditionalData(
  fields: readonly TlvField[],
  data: VietQRData,
  issues: IssueList,
): void {
  const field = findField(fields, '62');
  if (!field) {
    return;
  }
  if (!field.children) {
    issues.add('error', 'MALFORMED_TEMPLATE', 'additional data (ID 62) is not valid TLV', '62');
    return;
  }
  checkDuplicates(field.children, '62.', issues);
  for (const key of ADDITIONAL_KEYS) {
    const sub = findField(field.children, ADDITIONAL_DATA_IDS[key]);
    if (!sub) {
      continue;
    }
    data.additionalData[key] = sub.value;
    if (key !== 'consumerDataRequest' && Array.from(sub.value).length > MAX_ADDITIONAL_FIELD) {
      issues.add(
        'warning',
        'ADDITIONAL_FIELD_TOO_LONG',
        `${key} exceeds the EMV limit of ${MAX_ADDITIONAL_FIELD} characters`,
        `62.${sub.id}`,
      );
    }
  }
}
