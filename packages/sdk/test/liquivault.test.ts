import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { assetId } from '@stellarbooks-dev/core';
import { capture, inspect, matchFactoringPayout } from '../src/index.js';

it('links invoice 1 to the LiquiVault pool payment without booking revenue again', () => {
  const raw = gunzipSync(
    readFileSync(new URL('../../../fixtures/data/liquivault-6434502.xdr.gz', import.meta.url)),
  );
  const merchant = 'GBBX3BO554G7PMUGR4GX4BYR3QTM5ZNUPGLB4FDWTNCOER5TRQC766KD';
  const pool = 'CDEJYRAVEAC2XFGTFRLDTROJPRI77KJZA3E3NEDDC3MF64GNHKDDHZEY';
  const escrow = 'CCNQW6HDAGGUBI5DNWEWR5VVKEYVNOVATQGTHAQPIF3MBHNBOUO7QLON';
  const hash = 'ff33b5cbc28ef071af6413487ce9e52ec95f96bc1817d212ad6122ea02ee1b4f';
  const asset = assetId({
    kind: 'classic',
    code: 'LVTEST',
    issuer: 'GAVCH2DEZLPDA73A4TCBA4OLP3CAXVGAVRASYFSHGWCAQTCON6CNVXCX',
  });
  // Decoded by the pinned LiquiVault SDK in examples/liquivault.mjs.
  const invoice = {
    name: 'factored',
    invoiceId: 1n,
    merchant,
    faceValue: 100000000000n,
    netPayout: 97856200216n,
    totalDiscount: 2143799784n,
  } as const;
  const report = inspect([capture(raw.toString('base64'))], merchant);
  expect(report.matched).toBe(true);
  expect(report.suspense).toBe(0);
  expect(matchFactoringPayout(report, invoice, hash, escrow, asset)).toBeNull();
  const link = matchFactoringPayout(report, invoice, hash, pool, asset);
  expect(link?.invoiceId).toBe(1n);
  expect(report.entries.filter((e) => e.postingKey === link?.postingKey)).toHaveLength(1);
  expect(report.entries).toHaveLength(2);
});
