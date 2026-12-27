/**
 * Minimal EMV QR TLV ("ID-length-value") reader and writer.
 *
 * Every data object is a two-digit ID, a two-digit length and a value of that
 * many characters. Lengths count characters (Unicode code points), not bytes,
 * which only matters for the alternate-language template (ID "64").
 */

/** One parsed data object. Template values also carry their parsed children. */
export interface TlvField {
  /** Two-digit data object ID, e.g. `"38"`. */
  id: string;
  /** Declared length in characters. */
  length: number;
  /** Raw value. For templates this is the unparsed inner TLV string. */
  value: string;
  /** Position of the ID within the whole payload, in characters. */
  offset: number;
  /** Parsed sub-fields when the value is a template and parsed cleanly. */
  children?: TlvField[];
}

export interface TlvParseResult {
  fields: TlvField[];
  /** Set when the input stopped being valid TLV; `fields` holds what parsed before it. */
  error?: { offset: number; message: string };
}

const TWO_DIGITS = /^\d\d$/;

/**
 * Parses `chars[start..end)` as a flat sequence of TLV objects. Reported
 * offsets are indexes into `chars`.
 */
export function parseTlv(chars: readonly string[], start = 0, end = chars.length): TlvParseResult {
  const fields: TlvField[] = [];
  let pos = start;
  while (pos < end) {
    if (end - pos < 4) {
      return {
        fields,
        error: { offset: pos, message: 'truncated data object header' },
      };
    }
    const id = chars[pos] + chars[pos + 1];
    const lengthText = chars[pos + 2] + chars[pos + 3];
    if (!TWO_DIGITS.test(id)) {
      return { fields, error: { offset: pos, message: `invalid data object ID "${id}"` } };
    }
    if (!TWO_DIGITS.test(lengthText)) {
      return {
        fields,
        error: { offset: pos + 2, message: `invalid length "${lengthText}" for ID ${id}` },
      };
    }
    const length = Number(lengthText);
    const valueStart = pos + 4;
    if (valueStart + length > end) {
      return {
        fields,
        error: {
          offset: pos,
          message: `value of ID ${id} needs ${length} characters but only ${end - valueStart} remain`,
        },
      };
    }
    fields.push({
      id,
      length,
      value: chars.slice(valueStart, valueStart + length).join(''),
      offset: pos,
    });
    pos = valueStart + length;
  }
  return { fields };
}

/** Parses the value of `field` as a nested template and stores the children on it. */
export function parseTemplate(field: TlvField): TlvParseResult {
  const chars = Array.from(field.value);
  const result = parseTlv(chars);
  const shift = field.offset + 4;
  const fields = result.fields.map((child) => shiftOffsets(child, shift));
  if (!result.error) {
    field.children = fields;
  }
  return result.error
    ? { fields, error: { offset: result.error.offset + shift, message: result.error.message } }
    : { fields };
}

function shiftOffsets(field: TlvField, shift: number): TlvField {
  return { ...field, offset: field.offset + shift };
}

/** Returns the first field with the given ID. */
export function findField(fields: readonly TlvField[], id: string): TlvField | undefined {
  return fields.find((f) => f.id === id);
}

/**
 * Serialises one data object.
 *
 * @throws RangeError when the ID is not two digits or the value exceeds 99 characters.
 */
export function tlv(id: string, value: string): string {
  if (!TWO_DIGITS.test(id)) {
    throw new RangeError(`invalid data object ID "${id}"`);
  }
  const length = Array.from(value).length;
  if (length > 99) {
    throw new RangeError(`value of ID ${id} is ${length} characters; the maximum is 99`);
  }
  return id + String(length).padStart(2, '0') + value;
}
