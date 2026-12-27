/**
 * CRC-16/CCITT-FALSE as required by EMV QRCPS (data object ID "63").
 *
 * Parameters: width 16, polynomial 0x1021, initial value 0xFFFF, no input or
 * output reflection, no final XOR. The check value for the ASCII string
 * "123456789" is 0x29B1.
 */

const POLYNOMIAL = 0x1021;

function buildTable(): Uint16Array {
  const table = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i << 8;
    for (let bit = 0; bit < 8; bit++) {
      c = c & 0x8000 ? (c << 1) ^ POLYNOMIAL : c << 1;
    }
    table[i] = c & 0xffff;
  }
  return table;
}

const TABLE = buildTable();

/**
 * Encodes a string as UTF-8 without relying on `TextEncoder`, so the library
 * has no dependency on DOM or Node typings. Lone surrogates are replaced by
 * U+FFFD, matching the behaviour of `TextEncoder`.
 */
export function utf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    let cp = ch.codePointAt(0) ?? 0xfffd;
    if (cp >= 0xd800 && cp <= 0xdfff) {
      cp = 0xfffd;
    }
    if (cp < 0x80) {
      out.push(cp);
    } else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    }
  }
  return Uint8Array.from(out);
}

/**
 * Computes CRC-16/CCITT-FALSE. Strings are hashed as UTF-8 bytes.
 *
 * @returns the checksum as an unsigned 16-bit integer.
 */
export function crc16(input: string | Uint8Array): number {
  const bytes = typeof input === 'string' ? utf8Bytes(input) : input;
  let crc = 0xffff;
  for (const byte of bytes) {
    crc = ((crc << 8) ^ TABLE[((crc >> 8) ^ byte) & 0xff]) & 0xffff;
  }
  return crc;
}

/** Same as {@link crc16} but formatted as four upper-case hex digits. */
export function crc16Hex(input: string | Uint8Array): string {
  return crc16(input).toString(16).toUpperCase().padStart(4, '0');
}
