/** Globally unique identifier of the NAPAS 247 scheme inside a merchant account template. */
export const NAPAS_GUID = 'A000000727';

/** Data object ID that VietQR uses for the NAPAS consumer account template. */
export const NAPAS_TEMPLATE_ID = '38';

/** Service code for transfers to a bank account. */
export const SERVICE_ACCOUNT = 'QRIBFTTA';

/** Service code for transfers to a card number. */
export const SERVICE_CARD = 'QRIBFTTC';

/** ISO 4217 numeric code of the Vietnamese dong. */
export const CURRENCY_VND = '704';

/** ISO 3166-1 alpha-2 country code of Vietnam. */
export const COUNTRY_VN = 'VN';

/** Point of initiation value for a reusable (static) code. */
export const INITIATION_STATIC = '11';

/** Point of initiation value for a single-use (dynamic) code. */
export const INITIATION_DYNAMIC = '12';

/** Maximum characters of the merchant name (ID "59") per EMV QRCPS. */
export const MAX_MERCHANT_NAME = 25;

/** Maximum characters of the merchant city (ID "60") per EMV QRCPS. */
export const MAX_MERCHANT_CITY = 15;

/** Maximum characters of each additional data sub-field (ID "62") per EMV QRCPS. */
export const MAX_ADDITIONAL_FIELD = 25;

/** Maximum characters of the account or card number (merchant ID) in the NAPAS template. */
export const MAX_ACCOUNT_NUMBER = 19;

/** Sub-field IDs of the additional data template (ID "62"). */
export const ADDITIONAL_DATA_IDS = {
  billNumber: '01',
  mobileNumber: '02',
  storeLabel: '03',
  loyaltyNumber: '04',
  referenceLabel: '05',
  customerLabel: '06',
  terminalLabel: '07',
  purpose: '08',
  consumerDataRequest: '09',
} as const;

export type AdditionalDataKey = keyof typeof ADDITIONAL_DATA_IDS;
