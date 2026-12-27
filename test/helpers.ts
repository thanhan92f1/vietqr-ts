// Independent helpers used to build expected values without going through the
// library's own CRC implementation.

declare const TextEncoder: { new (): { encode(input: string): Uint8Array } };

/** Bit-by-bit CRC-16/CCITT-FALSE over UTF-8, deliberately not table driven. */
export function referenceCrc(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Appends "6304" and the checksum to a payload body. */
export function withCrc(body: string): string {
  const prefix = body + '6304';
  return prefix + referenceCrc(prefix);
}

/** Builds one TLV data object, counting length in code points. */
export function obj(id: string, value: string): string {
  return id + String(Array.from(value).length).padStart(2, '0') + value;
}

/** NAPAS consumer account template value. */
export function napas(bin: string, account: string, service = 'QRIBFTTA'): string {
  return (
    obj('00', 'A000000727') + obj('01', obj('00', bin) + obj('01', account)) + obj('02', service)
  );
}

/** A minimal valid body (without CRC) that tests can extend. */
export function body(extra: { poi?: string; tail?: string; template?: string } = {}): string {
  return (
    obj('00', '01') +
    obj('01', extra.poi ?? '11') +
    obj('38', extra.template ?? napas('970436', '0011001234567')) +
    obj('53', '704') +
    obj('58', 'VN') +
    (extra.tail ?? '')
  );
}
