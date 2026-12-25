import { nativeSnapshot, recent, verifyNative, toJson, toCsv } from '../packages/sdk/dist/index.js';
export async function watch(wallet) {
  const opening = await nativeSnapshot(wallet);
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2200));
    const closing = await nativeSnapshot(wallet);
    if (opening.ledger === closing.ledger) continue;
    const report = await recent(wallet, closing.ledger, closing.ledger - opening.ledger);
    const csv = toCsv(report.walletLedger, [
      'date',
      'postingKey',
      'accountCode',
      'asset',
      'debit',
      'credit',
      'balance',
    ]);
    return JSON.parse(
      toJson({ report: { ...report, native: verifyNative(report, opening, closing) }, csv }),
    );
  }
  throw new Error('No new testnet ledger. Try again.');
}
