// Checks that the built ESM entry point and minified ESM bundle load and work.
import * as main from '../dist/index.js';
import * as bundle from '../dist/bundle/vietqr.esm.min.js';

for (const [name, lib] of [
  ['dist/index.js', main],
  ['dist/bundle/vietqr.esm.min.js', bundle],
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
