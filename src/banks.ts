/**
 * Vietnamese bank identification numbers (BINs) used as the NAPAS acquirer ID
 * in VietQR payloads.
 *
 * Compiled from publicly listed information (the public VietQR bank list at
 * https://api.vietqr.io/v2/banks and the NAPAS member directory at
 * https://napas.com.vn). Banks merge and rename, so treat this table as a
 * convenience for display only. The encoder and decoder accept any six-digit
 * BIN, whether or not it appears here.
 */

export interface Bank {
  /** Six-digit NAPAS acquirer ID / bank BIN. */
  readonly bin: string;
  /** Common short name or brand. */
  readonly shortName: string;
  /** Registered or commonly used English name. */
  readonly name: string;
}

export const BANKS: readonly Bank[] = Object.freeze([
  { bin: '970400', shortName: 'Saigonbank', name: 'Saigon Bank for Industry and Trade' },
  { bin: '970403', shortName: 'Sacombank', name: 'Saigon Thuong Tin Commercial Joint Stock Bank' },
  {
    bin: '970405',
    shortName: 'Agribank',
    name: 'Vietnam Bank for Agriculture and Rural Development',
  },
  { bin: '970406', shortName: 'DongABank', name: 'DongA Commercial Joint Stock Bank' },
  {
    bin: '970407',
    shortName: 'Techcombank',
    name: 'Vietnam Technological and Commercial Joint Stock Bank',
  },
  { bin: '970408', shortName: 'GPBank', name: 'Global Petro Commercial Bank' },
  { bin: '970409', shortName: 'BacABank', name: 'Bac A Commercial Joint Stock Bank' },
  {
    bin: '970410',
    shortName: 'StandardChartered',
    name: 'Standard Chartered Bank (Vietnam) Limited',
  },
  { bin: '970412', shortName: 'PVcomBank', name: 'Vietnam Public Joint Stock Commercial Bank' },
  { bin: '970414', shortName: 'OceanBank', name: 'Ocean Commercial Bank (renamed MBV)' },
  {
    bin: '970415',
    shortName: 'VietinBank',
    name: 'Vietnam Joint Stock Commercial Bank for Industry and Trade',
  },
  { bin: '970416', shortName: 'ACB', name: 'Asia Commercial Joint Stock Bank' },
  {
    bin: '970418',
    shortName: 'BIDV',
    name: 'Joint Stock Commercial Bank for Investment and Development of Vietnam',
  },
  { bin: '970419', shortName: 'NCB', name: 'National Citizen Commercial Joint Stock Bank' },
  { bin: '970421', shortName: 'VRB', name: 'Vietnam - Russia Joint Venture Bank' },
  { bin: '970422', shortName: 'MB', name: 'Military Commercial Joint Stock Bank' },
  { bin: '970423', shortName: 'TPBank', name: 'Tien Phong Commercial Joint Stock Bank' },
  { bin: '970424', shortName: 'ShinhanBank', name: 'Shinhan Bank Vietnam Limited' },
  { bin: '970425', shortName: 'ABBANK', name: 'An Binh Commercial Joint Stock Bank' },
  { bin: '970426', shortName: 'MSB', name: 'Vietnam Maritime Commercial Joint Stock Bank' },
  { bin: '970427', shortName: 'VietABank', name: 'Viet A Commercial Joint Stock Bank' },
  { bin: '970428', shortName: 'NamABank', name: 'Nam A Commercial Joint Stock Bank' },
  { bin: '970429', shortName: 'SCB', name: 'Saigon Joint Stock Commercial Bank' },
  { bin: '970430', shortName: 'PGBank', name: 'Prosperity and Growth Commercial Joint Stock Bank' },
  {
    bin: '970431',
    shortName: 'Eximbank',
    name: 'Vietnam Export Import Commercial Joint Stock Bank',
  },
  { bin: '970432', shortName: 'VPBank', name: 'Vietnam Prosperity Joint Stock Commercial Bank' },
  { bin: '970433', shortName: 'VietBank', name: 'Vietnam Thuong Tin Commercial Joint Stock Bank' },
  { bin: '970434', shortName: 'IndovinaBank', name: 'Indovina Bank Limited' },
  {
    bin: '970436',
    shortName: 'Vietcombank',
    name: 'Joint Stock Commercial Bank for Foreign Trade of Vietnam',
  },
  {
    bin: '970437',
    shortName: 'HDBank',
    name: 'Ho Chi Minh City Development Joint Stock Commercial Bank',
  },
  { bin: '970438', shortName: 'BaoVietBank', name: 'Bao Viet Joint Stock Commercial Bank' },
  { bin: '970439', shortName: 'PublicBank', name: 'Public Bank Vietnam Limited' },
  { bin: '970440', shortName: 'SeABank', name: 'Southeast Asia Commercial Joint Stock Bank' },
  { bin: '970441', shortName: 'VIB', name: 'Vietnam International Commercial Joint Stock Bank' },
  { bin: '970442', shortName: 'HongLeong', name: 'Hong Leong Bank Vietnam Limited' },
  { bin: '970443', shortName: 'SHB', name: 'Saigon - Hanoi Commercial Joint Stock Bank' },
  { bin: '970444', shortName: 'CBBank', name: 'Vietnam Construction Bank' },
  { bin: '970446', shortName: 'COOPBANK', name: 'Co-operative Bank of Vietnam' },
  { bin: '970448', shortName: 'OCB', name: 'Orient Commercial Joint Stock Bank' },
  { bin: '970449', shortName: 'LPBank', name: 'Loc Phat Vietnam Joint Stock Commercial Bank' },
  { bin: '970452', shortName: 'KienlongBank', name: 'Kien Long Commercial Joint Stock Bank' },
  { bin: '970454', shortName: 'BVBank', name: 'Ban Viet Commercial Joint Stock Bank' },
  { bin: '970455', shortName: 'IBK-HN', name: 'Industrial Bank of Korea - Hanoi Branch' },
  {
    bin: '970456',
    shortName: 'IBK-HCM',
    name: 'Industrial Bank of Korea - Ho Chi Minh City Branch',
  },
  { bin: '970457', shortName: 'Woori', name: 'Woori Bank Vietnam Limited' },
  { bin: '970458', shortName: 'UOB', name: 'United Overseas Bank (Vietnam) Limited' },
  { bin: '970460', shortName: 'VietCredit', name: 'Vietnam Credit Finance Company' },
  { bin: '970462', shortName: 'Kookmin-HN', name: 'Kookmin Bank - Hanoi Branch' },
  { bin: '970463', shortName: 'Kookmin-HCM', name: 'Kookmin Bank - Ho Chi Minh City Branch' },
  { bin: '970466', shortName: 'KEBHana-HCM', name: 'KEB Hana Bank - Ho Chi Minh City Branch' },
  { bin: '970467', shortName: 'KEBHana-HN', name: 'KEB Hana Bank - Hanoi Branch' },
  { bin: '422589', shortName: 'CIMB', name: 'CIMB Bank (Vietnam) Limited' },
  { bin: '458761', shortName: 'HSBC', name: 'HSBC Bank (Vietnam) Limited' },
  { bin: '546034', shortName: 'CAKE', name: 'CAKE by VPBank (digital bank)' },
  { bin: '546035', shortName: 'Ubank', name: 'Ubank by VPBank (digital bank)' },
  { bin: '801011', shortName: 'Nonghyup-HN', name: 'Nonghyup Bank - Hanoi Branch' },
  { bin: '963388', shortName: 'Timo', name: 'Timo by Ban Viet Bank (digital bank)' },
] satisfies Bank[]);

const BY_BIN = new Map(BANKS.map((b) => [b.bin, b]));
const BY_SHORT_NAME = new Map(BANKS.map((b) => [b.shortName.toLowerCase(), b]));

/** Looks up a bank by its six-digit BIN. Returns `undefined` for unlisted BINs. */
export function findBank(bin: string): Bank | undefined {
  return BY_BIN.get(bin);
}

/** Looks up a bank by short name, ignoring case (e.g. `"vietcombank"`). */
export function findBankByShortName(shortName: string): Bank | undefined {
  return BY_SHORT_NAME.get(shortName.trim().toLowerCase());
}
