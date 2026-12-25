import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import {
  capture,
  inspect,
  nativeSnapshot,
  recent,
  verifyNative,
  toJson,
  toCsv,
} from '../packages/sdk/dist/index.js';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const ledger = capture(JSON.parse(read('../fixtures/data/testnet-ledger.json')).ledger.metadataXdr);
const samples = {
  Exchange: 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH',
  Payment: 'GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG',
  Soroban: 'GBTQA6F4QWMC4IK7L4NO5H57J336NM7UB4GGZEZTGSGKWPX2DYVPBRY6',
};
const assets = new Map([
  ['/', ['text/html', 'index.html']],
  ['/app.mjs', ['text/javascript', 'app.mjs']],
  ['/style.css', ['text/css', 'style.css']],
]);
let busy = false;
async function live(wallet) {
  if (busy) throw new Error('A live check is already running. Try again shortly.');
  busy = true;
  try {
    const opening = await nativeSnapshot(wallet);
    for (let i = 0; i < 5; i++) {
      await wait(2200);
      const closing = await nativeSnapshot(wallet);
      if (closing.ledger === opening.ledger) continue;
      const report = await recent(wallet, closing.ledger, closing.ledger - opening.ledger);
      return { ...report, native: verifyNative(report, opening, closing) };
    }
    throw new Error('No new ledger observed. Try again.');
  } finally {
    busy = false;
  }
}
export const server = createServer(async (req, res) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader('Cache-Control', 'no-store');
  const send = (status, mime, data) => {
    res.writeHead(status, { 'Content-Type': mime + '; charset=utf-8' });
    res.end(data);
  };
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && assets.has(pathname)) {
      const [mime, file] = assets.get(pathname);
      return send(200, mime, read(file));
    }
    if (pathname !== '/report' || req.method !== 'GET') return send(404, 'text/plain', 'Not found');
    const sample = searchParams.get('sample');
    const wallet = searchParams.get('wallet');
    if (sample !== null && !Object.hasOwn(samples, sample))
      return send(400, 'text/plain', 'Unknown sample');
    const report = sample ? inspect([ledger], samples[sample]) : await live(wallet ?? '');
    const csv = toCsv(report.walletLedger, [
      'date',
      'postingKey',
      'accountCode',
      'asset',
      'debit',
      'credit',
      'balance',
    ]);
    send(200, 'application/json', toJson({ report, csv }));
  } catch (error) {
    console.error(error.message);
    send(
      400,
      'text/plain',
      'Unable to read this account. Check the testnet G address and RPC availability, then retry.',
    );
  }
});
