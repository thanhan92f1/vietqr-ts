/**
 * Helpers for turning free text (often Vietnamese) into the printable ASCII
 * subset that EMV QR data objects are expected to carry.
 */

const COMBINING_MARKS = /[\u0300-\u036f]/g;

const SPECIAL_LETTERS: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  ð: 'd',
  Ð: 'D',
};

/**
 * Removes Vietnamese (and other Latin) diacritics: "Thanh toán đơn hàng" becomes
 * "Thanh toan don hang". Characters that are not Latin letters with marks are
 * left untouched.
 */
export function removeDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/[đĐðÐ]/g, (ch) => SPECIAL_LETTERS[ch] ?? ch)
    .normalize('NFC');
}

/** True when every character is printable ASCII (0x20 to 0x7E). */
export function isPrintableAscii(text: string): boolean {
  return /^[\x20-\x7e]*$/.test(text);
}

/**
 * Makes free text safe for an EMV QR field: removes diacritics, drops any
 * remaining character outside printable ASCII, collapses runs of whitespace
 * and trims the result.
 */
export function sanitizeText(text: string): string {
  return removeDiacritics(text)
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}
