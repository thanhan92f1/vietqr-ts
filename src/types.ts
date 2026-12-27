import type { Bank } from './banks.js';
import type { AdditionalDataKey } from './constants.js';
import type { TlvField } from './tlv.js';

/** Kind of destination: a bank account (`QRIBFTTA`) or a card number (`QRIBFTTC`). */
export type Service = 'account' | 'card';

/** `static` codes (point of initiation 11) are reusable; `dynamic` (12) are for one payment. */
export type Initiation = 'static' | 'dynamic';

/** Free-text sub-fields of the additional data template (ID "62"). */
export type AdditionalData = Partial<Record<AdditionalDataKey, string>>;

export interface EncodeOptions {
  /** Six-digit NAPAS acquirer ID (bank BIN), e.g. `"970436"`. Any BIN is accepted. */
  bin: string;
  /** Beneficiary account number (or card number when `service` is `"card"`), up to 19 characters. */
  accountNumber: string;
  /** Defaults to `"account"`. */
  service?: Service;
  /**
   * Defaults to `"dynamic"` when an amount is given and `"static"` otherwise.
   */
  initiation?: Initiation;
  /** Amount in VND. A positive integer, as a number or a digit string of at most 13 digits. */
  amount?: number | string;
  /** Optional four-digit merchant category code (ID "52"). */
  merchantCategoryCode?: string;
  /** Optional merchant / beneficiary name (ID "59"), at most 25 characters after sanitising. */
  merchantName?: string;
  /** Optional merchant city (ID "60"), at most 15 characters after sanitising. */
  merchantCity?: string;
  /** Bill or invoice number (ID "62", sub-field "01"). */
  billNumber?: string;
  /** Transfer description shown to the payer (ID "62", sub-field "08"). */
  purpose?: string;
  /** Reference label (ID "62", sub-field "05"). */
  referenceLabel?: string;
  /** Store label (ID "62", sub-field "03"). */
  storeLabel?: string;
  /** Customer label (ID "62", sub-field "06"). */
  customerLabel?: string;
  /** Terminal label (ID "62", sub-field "07"). */
  terminalLabel?: string;
  /**
   * Remove diacritics and non-ASCII characters from free-text fields before
   * encoding. Defaults to `true`. When `false`, non-ASCII text is an error.
   */
  normalizeText?: boolean;
  /**
   * Allow additional data sub-fields longer than the EMV limit of 25
   * characters (the template itself is still capped at 99). Some banking
   * apps accept longer descriptions; others truncate or reject them.
   * Defaults to `false`.
   */
  relaxLengths?: boolean;
}

export type IssueSeverity = 'error' | 'warning' | 'info';

/** Stable identifiers of validation findings. */
export type IssueCode =
  | 'EMPTY'
  | 'SURROUNDING_WHITESPACE'
  | 'MALFORMED_TLV'
  | 'MALFORMED_TEMPLATE'
  | 'DUPLICATE_FIELD'
  | 'NON_ASCII'
  | 'RESERVED_FIELD'
  | 'MISSING_PAYLOAD_FORMAT'
  | 'PAYLOAD_FORMAT_NOT_FIRST'
  | 'INVALID_PAYLOAD_FORMAT'
  | 'MISSING_POINT_OF_INITIATION'
  | 'INVALID_POINT_OF_INITIATION'
  | 'MISSING_NAPAS_ACCOUNT'
  | 'NAPAS_GUID_MISMATCH'
  | 'NAPAS_TEMPLATE_UNEXPECTED_ID'
  | 'MISSING_BENEFICIARY'
  | 'MISSING_BIN'
  | 'INVALID_BIN'
  | 'UNKNOWN_BIN'
  | 'MISSING_ACCOUNT'
  | 'INVALID_ACCOUNT'
  | 'INVALID_CARD_NUMBER'
  | 'MISSING_SERVICE_CODE'
  | 'UNSUPPORTED_SERVICE_CODE'
  | 'INVALID_MCC'
  | 'MISSING_CURRENCY'
  | 'UNSUPPORTED_CURRENCY'
  | 'INVALID_AMOUNT'
  | 'AMOUNT_HAS_DECIMALS'
  | 'AMOUNT_ZERO'
  | 'MISSING_COUNTRY'
  | 'INVALID_COUNTRY'
  | 'MERCHANT_NAME_TOO_LONG'
  | 'MERCHANT_CITY_TOO_LONG'
  | 'ADDITIONAL_FIELD_TOO_LONG'
  | 'MISSING_CRC'
  | 'CRC_NOT_LAST'
  | 'INVALID_CRC_FORMAT'
  | 'CRC_LOWERCASE'
  | 'CRC_MISMATCH';

export interface Issue {
  severity: IssueSeverity;
  code: IssueCode;
  message: string;
  /** Dotted data object path such as `"38.01.00"`, when the issue concerns one field. */
  path?: string;
}

/** Everything {@link decode} could extract. Fields are `undefined` when absent or unreadable. */
export interface VietQRData {
  payloadFormatIndicator?: string;
  /** Raw point of initiation method (`"11"` or `"12"`). */
  pointOfInitiation?: string;
  initiation?: Initiation;
  /** ID of the template holding the NAPAS account data, normally `"38"`. */
  merchantAccountTemplateId?: string;
  guid?: string;
  /** NAPAS acquirer ID / bank BIN. */
  bin?: string;
  /** Matching entry from {@link BANKS}, if the BIN is listed. */
  bank?: Bank;
  accountNumber?: string;
  /** Raw service code, e.g. `"QRIBFTTA"`. */
  serviceCode?: string;
  service?: Service;
  merchantCategoryCode?: string;
  currency?: string;
  /** Raw transaction amount string (ID "54"). */
  amount?: string;
  /** Numeric amount when ID "54" is well-formed. */
  amountValue?: number;
  countryCode?: string;
  merchantName?: string;
  merchantCity?: string;
  postalCode?: string;
  additionalData: AdditionalData;
  /** Checksum as found in the payload (ID "63"). */
  crc?: string;
  /** Complete parsed TLV tree, including proprietary fields. */
  fields: TlvField[];
}

export interface DecodeResult {
  /** `true` when there are no issues of severity `"error"`. */
  valid: boolean;
  data: VietQRData;
  issues: Issue[];
}

export interface ValidationResult {
  valid: boolean;
  issues: Issue[];
}
