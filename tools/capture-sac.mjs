// Save only verified SAC mint or burn captures to the ignored build directory.
import { writeFileSync } from 'node:fs';
import { capture, toJson } from '../packages/sdk/dist/index.js';
const rpcUrl = 'https://soroban-testnet.stellar.org';
const startLedger = Number(process.argv[2]);
const limit = Number(process.argv[3] ?? 1);
if (
  !Number.isSafeInteger(startLedger) ||
  startLedger < 1 ||
  !Number.isInteger(limit) ||
  limit < 1 ||
  limit > 50
)
  throw new Error('Expected start ledger and count (1-50)');
const response = await fetch(rpcUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'getLedgers',
    params: { startLedger, pagination: { limit } },
  }),
});
const { result } = await response.json();
for (const [i, ledger] of result.ledgers.entries()) {
  const decoded = capture(ledger.metadataXdr);
  if (decoded.sequence !== startLedger + i) throw new Error('Unexpected ledger');
  for (const tx of decoded.transactions)
    for (const e of tx.contractEvents ?? []) {
      if (!['mint', 'burn'].includes(e.type)) continue;
      const file = 'dist/sac-' + decoded.sequence + '.json';
      writeFileSync(
        file,
        toJson({
          network: 'testnet',
          rpcUrl,
          capturedAt: new Date().toISOString(),
          ledger: {
            sequence: decoded.sequence,
            hash: ledger.hash,
            metadataXdr: ledger.metadataXdr,
          },
        }),
      );
      console.log(file, tx.txIndex, tx.txHash, toJson(e), toJson(tx.deltas));
    }
}
