import { describe, expect, it } from 'vitest';
import { parseTlv, tlv } from '../src/index.js';
import { parseTemplate } from '../src/tlv.js';

describe('tlv', () => {
  it('serialises with a two-digit length', () => {
    expect(tlv('00', '01')).toBe('000201');
    expect(tlv('59', 'A')).toBe('5901A');
    expect(tlv('62', '')).toBe('6200');
  });

  it('counts code points, not UTF-16 units', () => {
    expect(tlv('64', '😀')).toBe('6401😀');
  });

  it('rejects bad IDs and long values', () => {
    expect(() => tlv('1', 'x')).toThrow(RangeError);
    expect(() => tlv('AB', 'x')).toThrow(RangeError);
    expect(() => tlv('62', 'x'.repeat(100))).toThrow(/maximum is 99/);
    expect(tlv('62', 'x'.repeat(99))).toHaveLength(103);
  });
});

describe('parseTlv', () => {
  it('parses a flat sequence', () => {
    const { fields, error } = parseTlv(Array.from('000201010211'));
    expect(error).toBeUndefined();
    expect(fields.map((f) => [f.id, f.length, f.value, f.offset])).toEqual([
      ['00', 2, '01', 0],
      ['01', 2, '11', 6],
    ]);
  });

  it('reports truncated headers, bad digits and overruns', () => {
    expect(parseTlv(Array.from('000201000')).error?.message).toMatch(/truncated/);
    expect(parseTlv(Array.from('0A0201')).error?.message).toMatch(/invalid data object ID/);
    expect(parseTlv(Array.from('00x201')).error?.message).toMatch(/invalid length/);
    const overrun = parseTlv(Array.from('000201015')).error;
    expect(overrun).toBeDefined();
    const tooLong = parseTlv(Array.from('00050123'));
    expect(tooLong.error?.message).toMatch(/needs 5 characters but only 4 remain/);
    expect(tooLong.fields).toEqual([]);
  });

  it('keeps the fields parsed before an error', () => {
    const { fields, error } = parseTlv(Array.from('000201ZZ'));
    expect(fields).toHaveLength(1);
    expect(error?.offset).toBe(6);
  });

  it('parses nested templates with absolute offsets', () => {
    const { fields } = parseTlv(Array.from('0002016208010412345'));
    const template = fields[1];
    expect(template.id).toBe('62');
    // ID 62 holds "01041234"; the trailing "5" only breaks the outer sequence.
    const result = parseTemplate(template);
    expect(result.error).toBeUndefined();
    expect(template.children?.[0]).toMatchObject({ id: '01', value: '1234', offset: 10 });
  });

  it('does not attach children to an invalid template', () => {
    const { fields } = parseTlv(Array.from('6203abc'));
    const result = parseTemplate(fields[0]);
    expect(result.error?.offset).toBe(4);
    expect(fields[0].children).toBeUndefined();
  });
});
