import { inspect, verifyIssued, verifyNative } from '../packages/sdk/dist/index.js';
import { match } from '../examples/receipt.mjs';

export function merchant() {
  const wallet = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
  const payer = 'GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG';
  const asset = 'classic:USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
  const base = { feeBump: false, successful: true, feeCharged: 100n, deltasComplete: true };
  const receipt = {
    ...base,
    txHash: '1'.repeat(64),
    txIndex: 0,
    feePayer: payer,
    operations: [
      { index: 0, type: 'payment', detail: { destination: wallet, asset, amount: '1000000000' } },
    ],
    deltas: [
      { wallet, asset, deltaUnits: 1000000000n },
      { wallet: payer, asset, deltaUnits: -1000000000n },
    ],
  };
  const swap = {
    ...base,
    txHash: '2'.repeat(64),
    txIndex: 1,
    feePayer: wallet,
    operations: [
      {
        index: 0,
        type: 'path_payment_strict_send',
        detail: { destination: wallet, sendAsset: asset, destAsset: 'native' },
      },
    ],
    deltas: [
      { wallet, asset, deltaUnits: -250000000n, opIndex: 0 },
      { wallet, asset: 'native', deltaUnits: 1000000000n, opIndex: 0 },
    ],
  };
  const report = inspect(
    [
      {
        network: 'testnet',
        sequence: 2,
        ledgerCloseTime: '2026-01-02T00:00:00Z',
        transactions: [receipt, swap],
      },
    ],
    wallet,
  );
  const invoice = {
    id: 'INV-100',
    payer,
    recipient: wallet,
    asset,
    units: 1000000000n,
    txHash: '1'.repeat(64),
  };
  const sourceKey = match(report, invoice, 'in', new Set());
  if (!sourceKey) throw new Error('Invoice mismatch');
  const opening = { wallet, ledger: 1, units: 100000000n };
  const trust = { wallet, network: 'testnet', asset, ledger: 1, units: 0n };
  return {
    ...report,
    synthetic: true,
    invoice: { ...invoice, sourceKey },
    native: verifyNative(report, opening, { wallet, ledger: 2, units: 1099999900n }),
    issued: verifyIssued(report, trust, { ...trust, ledger: 2, units: 750000000n }),
  };
}
