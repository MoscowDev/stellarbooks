import { merchant } from './merchant.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { watch, exportReport } from './watch.mjs';
import { capture, inspect } from '../packages/sdk/dist/index.js';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const ledger = capture(JSON.parse(read('../fixtures/data/testnet-ledger.json')).ledger.metadataXdr);
const claim = capture(
  JSON.parse(read('../fixtures/data/captured/claimable_balance-5919620.json')).ledger.metadataXdr,
);
const samples = {
  Merchant: null,
  Review: 'GDKYN3E5DRQA37SE72FVIIXCKIS3N4AWHI65UQIYUOMWWQOGOBIDXSBJ',
  Exchange: 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH',
  Payment: 'GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG',
  Soroban: 'GBTQA6F4QWMC4IK7L4NO5H57J336NM7UB4GGZEZTGSGKWPX2DYVPBRY6',
};
const assets = new Map([
  ['/', ['text/html', 'index.html']],
  ['/app.mjs', ['text/javascript', 'app.mjs']],
  ['/style.css', ['text/css', 'style.css']],
]);
let bundle;
let busy = false;
export const server = createServer(async (req, res) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' https://soroban-testnet.stellar.org; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader('Cache-Control', 'no-store');
  const send = (status, mime, data) => {
    res.writeHead(status, { 'Content-Type': mime + '; charset=utf-8' });
    res.end(data);
  };
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (pathname === '/attestation.mjs' && req.method === 'GET') {
      const { build } = await import('vite');
      bundle ??= await build({
        configFile: false,
        build: {
          write: false,
          lib: { entry: 'packages/sdk/dist/attestation.js', formats: ['es'] },
          rolldownOptions: { output: { codeSplitting: false } },
        },
      });
      return send(200, 'text/javascript', bundle[0].output[0].code);
    }
    if (req.method === 'GET' && assets.has(pathname)) {
      const [mime, file] = assets.get(pathname);
      return send(200, mime, read(file));
    }
    if (pathname !== '/report' || req.method !== 'GET') return send(404, 'text/plain', 'Not found');
    const sample = searchParams.get('sample');
    const wallet = searchParams.get('wallet');
    if (sample !== null && !Object.hasOwn(samples, sample))
      return send(400, 'text/plain', 'Unknown sample');
    if (!sample) {
      if (busy) return send(429, 'text/plain', 'Live check in progress.');
      busy = true;
      try {
        return send(
          200,
          'application/json',
          JSON.stringify(
            await watch(wallet ?? '', searchParams.get('code'), searchParams.get('issuer')),
          ),
        );
      } finally {
        busy = false;
      }
    }
    const report =
      sample === 'Merchant'
        ? merchant()
        : inspect([sample === 'Review' ? claim : ledger], samples[sample]);
    send(200, 'application/json', JSON.stringify(exportReport(report)));
  } catch (error) {
    console.error(error.message);
    send(
      400,
      'text/plain',
      'Unable to read this account. Check the testnet G address and RPC availability, then retry.',
    );
  }
});
