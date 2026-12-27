// Checks that the CommonJS build and the IIFE bundle load and work.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const cjs = require('../dist/index.cjs');

const sandbox = {};
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '../dist/bundle/vietqr.min.js'), 'utf8'),
  sandbox,
);

for (const [name, lib] of [
  ['dist/index.cjs', cjs],
  ['dist/bundle/vietqr.min.js', sandbox.VietQR],
]) {
  if (lib.crc16('123456789') !== 0x29b1) {
    throw new Error(`${name}: unexpected CRC`);
  }
  const payload = lib.encode({ bin: '970436', accountNumber: '0123456789', amount: 10000 });
  if (!lib.validate(payload).valid) {
    throw new Error(`${name}: round trip failed`);
  }
  console.log(`${name}: ok`);
}
