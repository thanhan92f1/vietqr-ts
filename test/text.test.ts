import { describe, expect, it } from 'vitest';
import { isPrintableAscii, removeDiacritics, sanitizeText } from '../src/index.js';

describe('removeDiacritics', () => {
  it('strips Vietnamese tone and vowel marks', () => {
    expect(removeDiacritics('Thanh toán đơn hàng')).toBe('Thanh toan don hang');
    expect(removeDiacritics('Nguyễn Thị Hương Giang')).toBe('Nguyen Thi Huong Giang');
    expect(removeDiacritics('ĐẶNG VĂN ĐỨC')).toBe('DANG VAN DUC');
    expect(removeDiacritics('ắằẳẵặ ấầẩẫậ ếềểễệ ốồổỗộ ớờởỡợ ứừửữự ýỳỷỹỵ')).toBe(
      'aaaaa aaaaa eeeee ooooo ooooo uuuuu yyyyy',
    );
  });

  it('handles precomposed and decomposed input alike', () => {
    expect(removeDiacritics('Hà Nội'.normalize('NFD'))).toBe('Ha Noi');
    expect(removeDiacritics('Hà Nội'.normalize('NFC'))).toBe('Ha Noi');
  });

  it('leaves non-Latin text alone', () => {
    expect(removeDiacritics('北京')).toBe('北京');
  });
});

describe('sanitizeText', () => {
  it('produces printable ASCII with collapsed whitespace', () => {
    expect(sanitizeText('  Chuyển\ttiền\n  tháng 12 ✓  ')).toBe('Chuyen tien thang 12');
    expect(sanitizeText('Quà 🎁 tặng')).toBe('Qua tang');
  });

  it('keeps ASCII punctuation', () => {
    expect(sanitizeText('INV-2024/01 #5 (paid)')).toBe('INV-2024/01 #5 (paid)');
  });
});

describe('isPrintableAscii', () => {
  it('accepts only 0x20 to 0x7E', () => {
    expect(isPrintableAscii('Hello, world ~')).toBe(true);
    expect(isPrintableAscii('')).toBe(true);
    expect(isPrintableAscii('tab\there')).toBe(false);
    expect(isPrintableAscii('café')).toBe(false);
  });
});
