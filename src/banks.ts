/**
 * Vietnamese bank identification numbers (BINs) used as the NAPAS acquirer ID
 * in VietQR payloads.
 *
 * The data lives in `banks-data.json`, which `scripts/update-banks.mjs`
 * regenerates from the public VietQR bank list (https://api.vietqr.io/v2/banks).
 * Banks merge and rename, so treat this table as a convenience for display
 * only. The encoder and decoder accept any six-digit BIN, whether or not it
 * appears here.
 */
import data from './banks-data.json';

export interface Bank {
  /** Six-digit NAPAS acquirer ID / bank BIN. */
  readonly bin: string;
  /** Short name or brand as published by the source, e.g. `"Vietcombank"`. */
  readonly shortName: string;
  /** Full name as published by the source (in Vietnamese). */
  readonly name: string;
  /** Bank code used by the source, e.g. `"VCB"`. May be empty. */
  readonly code: string;
  /** SWIFT/BIC code when the source lists one. */
  readonly swiftCode: string | null;
}

/** URL the bank table was generated from. */
export const BANKS_SOURCE: string = data.source;

/** Date (UTC, `YYYY-MM-DD`) on which the bank data last changed in the source. */
export const BANKS_RETRIEVED_AT: string = data.retrievedAt;

export const BANKS: readonly Bank[] = Object.freeze(
  data.banks.map((bank): Bank => Object.freeze({ ...bank, swiftCode: bank.swiftCode ?? null })),
);

const BY_BIN = new Map(BANKS.map((b) => [b.bin, b]));
const BY_SHORT_NAME = new Map(BANKS.map((b) => [b.shortName.toLowerCase(), b]));
const BY_CODE = new Map(BANKS.filter((b) => b.code !== '').map((b) => [b.code.toLowerCase(), b]));

/** Looks up a bank by its six-digit BIN. Returns `undefined` for unlisted BINs. */
export function findBank(bin: string): Bank | undefined {
  return BY_BIN.get(bin);
}

/** Looks up a bank by short name, ignoring case (e.g. `"vietcombank"`). */
export function findBankByShortName(shortName: string): Bank | undefined {
  return BY_SHORT_NAME.get(shortName.trim().toLowerCase());
}

/** Looks up a bank by the source's bank code, ignoring case (e.g. `"VCB"`). */
export function findBankByCode(code: string): Bank | undefined {
  return BY_CODE.get(code.trim().toLowerCase());
}
