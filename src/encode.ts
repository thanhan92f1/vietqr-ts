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
import { VietQRError } from './errors.js';
import { isPrintableAscii, sanitizeText } from './text.js';
import { tlv } from './tlv.js';
import type { EncodeOptions } from './types.js';

const ACCOUNT_PATTERN = new RegExp(`^[0-9A-Za-z]{1,${MAX_ACCOUNT_NUMBER}}$`);
const CARD_PATTERN = new RegExp(`^[0-9]{1,${MAX_ACCOUNT_NUMBER}}$`);

/** Additional data sub-fields the encoder writes, in ID order. */
const ADDITIONAL_FIELDS = [
  'billNumber',
  'storeLabel',
  'referenceLabel',
  'customerLabel',
  'terminalLabel',
  'purpose',
] as const satisfies readonly AdditionalDataKey[];

/**
 * Builds a VietQR payload string (EMV QRCPS merchant-presented mode, NAPAS 247
 * profile) including the CRC. Render the returned string with any QR code
 * library.
 *
 * @throws {VietQRError} when an option is missing, malformed or too long.
 */
export function encode(options: EncodeOptions): string {
  const bin = String(options.bin ?? '');
  if (!/^\d{6}$/.test(bin)) {
    throw new VietQRError('INVALID_BIN', 'bin', `bin must be exactly 6 digits, got "${bin}"`);
  }

  const service = options.service ?? 'account';
  if (service !== 'account' && service !== 'card') {
    throw new VietQRError(
      'INVALID_SERVICE',
      'service',
      `service must be "account" or "card", got "${String(service)}"`,
    );
  }

  const accountNumber = String(options.accountNumber ?? '');
  const accountPattern = service === 'card' ? CARD_PATTERN : ACCOUNT_PATTERN;
  if (!accountPattern.test(accountNumber)) {
    const expected =
      service === 'card'
        ? `1 to ${MAX_ACCOUNT_NUMBER} digits`
        : `1 to ${MAX_ACCOUNT_NUMBER} letters or digits`;
    throw new VietQRError(
      'INVALID_ACCOUNT',
      'accountNumber',
      `accountNumber must be ${expected}, got "${accountNumber}"`,
    );
  }

  const amount = normalizeAmount(options.amount);

  const initiation = options.initiation ?? (amount === undefined ? 'static' : 'dynamic');
  if (initiation !== 'static' && initiation !== 'dynamic') {
    throw new VietQRError(
      'INVALID_INITIATION',
      'initiation',
      `initiation must be "static" or "dynamic", got "${String(initiation)}"`,
    );
  }

  const mcc = options.merchantCategoryCode;
  if (mcc !== undefined && !/^\d{4}$/.test(mcc)) {
    throw new VietQRError(
      'INVALID_MCC',
      'merchantCategoryCode',
      `merchantCategoryCode must be 4 digits, got "${mcc}"`,
    );
  }

  const normalize = options.normalizeText ?? true;
  const additionalLimit = options.relaxLengths ? 99 - 4 : MAX_ADDITIONAL_FIELD;
  const merchantName = cleanText(
    options.merchantName,
    'merchantName',
    normalize,
    MAX_MERCHANT_NAME,
  );
  const merchantCity = cleanText(
    options.merchantCity,
    'merchantCity',
    normalize,
    MAX_MERCHANT_CITY,
  );

  let additional = '';
  for (const key of ADDITIONAL_FIELDS) {
    const value = cleanText(options[key], key, normalize, additionalLimit);
    if (value !== undefined) {
      additional += tlv(ADDITIONAL_DATA_IDS[key], value);
    }
  }
  if (Array.from(additional).length > 99) {
    throw new VietQRError(
      'ADDITIONAL_DATA_TOO_LONG',
      'additionalData',
      `additional data fields total ${additional.length} characters once encoded; the maximum is 99`,
    );
  }

  const beneficiary = tlv('00', bin) + tlv('01', accountNumber);
  const accountTemplate =
    tlv('00', NAPAS_GUID) +
    tlv('01', beneficiary) +
    tlv('02', service === 'card' ? SERVICE_CARD : SERVICE_ACCOUNT);

  let payload =
    tlv('00', '01') +
    tlv('01', initiation === 'static' ? INITIATION_STATIC : INITIATION_DYNAMIC) +
    tlv(NAPAS_TEMPLATE_ID, accountTemplate);
  if (mcc !== undefined) {
    payload += tlv('52', mcc);
  }
  payload += tlv('53', CURRENCY_VND);
  if (amount !== undefined) {
    payload += tlv('54', amount);
  }
  payload += tlv('58', COUNTRY_VN);
  if (merchantName !== undefined) {
    payload += tlv('59', merchantName);
  }
  if (merchantCity !== undefined) {
    payload += tlv('60', merchantCity);
  }
  if (additional !== '') {
    payload += tlv('62', additional);
  }
  payload += '6304';
  return payload + crc16Hex(payload);
}

function normalizeAmount(amount: number | string | undefined): string | undefined {
  if (amount === undefined || amount === '') {
    return undefined;
  }
  if (typeof amount === 'number') {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 9_999_999_999_999) {
      throw new VietQRError(
        'INVALID_AMOUNT',
        'amount',
        `amount must be a positive whole number of VND with at most 13 digits, got ${amount}`,
      );
    }
    return String(amount);
  }
  if (typeof amount !== 'string' || !/^[1-9]\d{0,12}$/.test(amount)) {
    throw new VietQRError(
      'INVALID_AMOUNT',
      'amount',
      `amount must be a positive whole number of VND with at most 13 digits, got "${String(amount)}"`,
    );
  }
  return amount;
}

function cleanText(
  value: string | undefined,
  field: string,
  normalize: boolean,
  maxLength: number,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new VietQRError('INVALID_TEXT', field, `${field} must be a string`);
  }
  const text = normalize ? sanitizeText(value) : value;
  if (!isPrintableAscii(text)) {
    throw new VietQRError(
      'INVALID_TEXT',
      field,
      `${field} contains characters outside printable ASCII; pass normalizeText: true or use sanitizeText()`,
    );
  }
  if (text.length > maxLength) {
    throw new VietQRError(
      'FIELD_TOO_LONG',
      field,
      `${field} is ${text.length} characters; the maximum is ${maxLength}`,
    );
  }
  return text === '' ? undefined : text;
}
