# vietqr-ts

Encode, decode and validate **VietQR** payment strings in TypeScript.

VietQR is the Vietnamese interbank QR standard run over the NAPAS 247 fast
transfer network. A VietQR code is an EMVCo *Merchant-Presented Mode* QR
payload (EMV QRCPS-MPM) with a NAPAS-specific account template. This library
builds and parses that text payload; it does not draw QR images.

* Zero runtime dependencies; the minified bundle is about 18 kB including the
  bank table.
* Works in browsers, Node.js 18+, Deno and Bun. Ships ESM, CommonJS, type
  definitions and a minified IIFE bundle (`window.VietQR`).
* `decode()` never throws on bad input: it returns everything it could read
  plus a list of typed validation issues with stable codes.
* Diacritics in free-text fields ("Thanh toán đơn hàng") are converted to
  ASCII automatically.

## Install

```sh
npm install vietqr-ts
```

The package is not published to the npm registry yet. Until it is, install a
tarball from the [GitHub releases](https://github.com/thanhan92f1/vietqr-ts/releases):

```sh
npm install https://github.com/thanhan92f1/vietqr-ts/releases/download/v0.1.0/vietqr-ts-0.1.0.tgz
```

For a plain `<script>` tag, download `vietqr-<version>.min.js` from the same
release and use the global `VietQR` object (see `examples/browser.html`). With
Deno, import the ESM bundle `vietqr-<version>.esm.min.js` or use `npm:` specifiers
once the package is on a registry.

Release assets are listed in `SHA256SUMS`; verify them with
`sha256sum -c SHA256SUMS`.

## Usage

### Encode

```ts
import { encode } from 'vietqr-ts';

const payload = encode({
  bin: '970436', // bank BIN (NAPAS acquirer ID)
  accountNumber: '0123456789',
  amount: 150000, // VND, optional
  purpose: 'Thanh toán đơn hàng 1024', // becomes "Thanh toan don hang 1024"
});
// "00020101021238540010A00000072701240006970436011001234567890208QRIBFTTA5303704..."
```

Then render `payload` with any QR library, for example
[`qrcode`](https://www.npmjs.com/package/qrcode) (see `examples/render-qr.mjs`).

Options:

| Option | ID | Notes |
| --- | --- | --- |
| `bin` | 38.01.00 | Six digits. Any BIN is accepted, listed or not. |
| `accountNumber` | 38.01.01 | 1 to 19 letters or digits; digits only for cards. |
| `service` | 38.02 | `'account'` (`QRIBFTTA`, default) or `'card'` (`QRIBFTTC`). |
| `initiation` | 01 | `'static'` (11) or `'dynamic'` (12). Default: dynamic if `amount` is set. |
| `amount` | 54 | Positive whole VND, number or digit string, at most 13 digits. |
| `merchantCategoryCode` | 52 | Four digits, optional. |
| `merchantName` | 59 | At most 25 characters. |
| `merchantCity` | 60 | At most 15 characters. |
| `billNumber` | 62.01 | At most 25 characters. |
| `storeLabel` | 62.03 | At most 25 characters. |
| `referenceLabel` | 62.05 | At most 25 characters. |
| `customerLabel` | 62.06 | At most 25 characters. |
| `terminalLabel` | 62.07 | At most 25 characters. |
| `purpose` | 62.08 | Transfer description, at most 25 characters. |
| `normalizeText` | | Default `true`: strip diacritics and non-ASCII from text fields. |
| `relaxLengths` | | Default `false`: allow 62.xx values longer than 25 (template still capped at 99). |

Currency (53 = `704`) and country (58 = `VN`) are always written. Invalid input
throws a `VietQRError` with `code` (for example `INVALID_AMOUNT`) and `field`.

### Decode and validate

```ts
import { decode, validate } from 'vietqr-ts';

const { valid, data, issues } = decode(scannedText);
if (valid) {
  console.log(data.bank?.shortName, data.accountNumber, data.amountValue);
  console.log(data.additionalData.purpose);
}
for (const issue of issues) {
  console.log(issue.severity, issue.code, issue.path, issue.message);
}

validate(scannedText); // { valid: boolean, issues: Issue[] }
```

`valid` is `true` when there is no issue of severity `error`. Warnings flag
things that many apps accept but the specifications discourage (over-long
names, a lower-case CRC, a decimal point in a VND amount); `info` items are
purely informational (for example a BIN that is not in the bundled table).

What is checked:

* TLV structure, including nested templates (26 to 51, 62, 64, 80 to 99) and
  duplicate IDs.
* Payload format indicator `01` as the first object; point of initiation 11/12.
* NAPAS template: GUID `A000000727`, beneficiary sub-template with a six-digit
  BIN and an account or card number, service code `QRIBFTTA`/`QRIBFTTC`. Other
  service codes (such as merchant payment codes) are reported as warnings.
* Currency `704`, country `VN`, amount format (at most 13 characters, no minor
  unit for VND), MCC format.
* EMV length limits for merchant name/city and additional data sub-fields.
* CRC-16/CCITT-FALSE (ID 63) must be last, four hex digits, and match.

`data.fields` holds the full parsed TLV tree, so proprietary fields that a
bank adds are not lost.

### Other helpers

```ts
import {
  crc16,
  crc16Hex,
  removeDiacritics,
  sanitizeText,
  BANKS,
  findBank,
  findBankByCode,
  findBankByShortName,
} from 'vietqr-ts';

crc16('123456789'); // 0x29b1
crc16Hex('123456789'); // "29B1"
removeDiacritics('Nguyễn Văn Đức'); // "Nguyen Van Duc"
sanitizeText(' Quà 🎁\ttặng '); // "Qua tang"
findBank('970436'); // { bin: '970436', shortName: 'Vietcombank', code: 'VCB', ... }
findBankByShortName('techcombank')?.bin; // "970407"
findBankByCode('VCB')?.shortName; // "Vietcombank"
```

`parseTlv()` and `tlv()` are exported for working with raw EMV TLV data.

## Bank table

`BANKS` lists 77 banks, digital banks and payment institutions with their
six-digit BIN (the NAPAS acquirer ID), short name, full name (in Vietnamese, as
published), bank code and SWIFT code where available.

* Source: the public VietQR bank list, <https://api.vietqr.io/v2/banks>
  (exported as `BANKS_SOURCE`).
* Data last changed on: <!-- banks-retrieved -->2026-12-27<!-- /banks-retrieved -->
  (exported as `BANKS_RETRIEVED_AT`).
* `src/banks-data.json` is generated by `npm run update-banks`
  (`scripts/update-banks.mjs`). A scheduled workflow regenerates it every
  month; when the source changes it pushes a `data/banks-YYYYMM` branch and
  opens an issue with a compare link, and a maintainer opens the pull request. When two source
  entries share a BIN, the one with the lowest source id is kept.

Banks merge, rename and join the network over time, so the table may lag
behind the source. It is only used for display (`data.bank`) and never to
reject a payload. Pass any BIN you need.

## Limitations

* Not affiliated with or endorsed by NAPAS, the State Bank of Vietnam or any
  bank. The rules implemented here come from the public EMV QRCPS-MPM
  specification and publicly documented VietQR conventions.
* Banks and wallets may add proprietary fields or interpret limits differently
  (for example accepting descriptions longer than 25 characters). The decoder
  keeps unknown fields and reports deviations as warnings where reasonable,
  but a payload that passes `validate()` can still be refused by a particular
  app.
* Only VND (704) and country VN are considered valid; this is not a general
  EMV QR library for other national schemes.
* No QR image generation. Use a QR library of your choice.
* The alternate language template (64) is parsed but not produced by `encode()`.

## Development

```sh
npm install
npm test            # vitest, including fast-check property tests
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run format:check
npm run build       # dist/: ESM, CJS, .d.ts and minified bundles
```

## Related projects

* [emvqr-dotnet](https://github.com/thanhan92f1/emvqr-dotnet): EMVCo QR
  parsing and building for .NET.
* [wc-vietqr-gateway](https://github.com/thanhan92f1/wc-vietqr-gateway): a
  WooCommerce payment gateway for VietQR bank transfers.

This TypeScript library is an independent implementation, not a port of either.

## Tóm tắt (tiếng Việt)

`vietqr-ts` là thư viện TypeScript không phụ thuộc gói nào để **tạo, đọc và
kiểm tra chuỗi VietQR** (chuẩn EMVCo MPM theo hồ sơ NAPAS 247): mã BIN ngân
hàng, số tài khoản hoặc số thẻ, số tiền, nội dung chuyển khoản và mã CRC. Nội
dung có dấu tiếng Việt được tự động chuyển thành không dấu. Hàm `decode()`
không ném lỗi mà trả về dữ liệu đọc được cùng danh sách lỗi/cảnh báo. Thư viện
không vẽ ảnh QR (hãy dùng một thư viện QR bất kỳ) và không liên kết với NAPAS
hay ngân hàng nào. Danh sách BIN ngân hàng lấy từ nguồn công khai và có thể
thay đổi.

## License

[MIT](LICENSE)
