// Renders a VietQR payload as a PNG and as terminal text.
//
// This library does not draw QR codes. This example uses the third-party
// "qrcode" package (https://www.npmjs.com/package/qrcode), which is not a
// dependency of vietqr-ts. Run it from a project where both are installed:
//
//   npm install vietqr-ts qrcode
//   node render-qr.mjs
import QRCode from 'qrcode';
import { encode, decode } from 'vietqr-ts';

const payload = encode({
  bin: '970436', // pick any BIN; see BANKS / findBankByShortName()
  accountNumber: '0123456789',
  amount: 150000,
  purpose: 'Thanh toán đơn hàng 1024', // diacritics are removed automatically
});

console.log(payload);
console.log(decode(payload).data.additionalData.purpose); // "Thanh toan don hang 1024"

// Error correction level M is a common choice for payment codes.
await QRCode.toFile('vietqr.png', payload, { errorCorrectionLevel: 'M', margin: 2 });
console.log(await QRCode.toString(payload, { type: 'terminal', small: true }));
