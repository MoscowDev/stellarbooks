import {
  nativeSnapshot,
  issuedSnapshot,
  verifyIssued,
  recent,
  verifyNative,
  toJson,
  toCsv,
} from '../packages/sdk/dist/index.js';
export async function watch(wallet, code, issuer) {
  if (Boolean(code) !== Boolean(issuer)) throw new Error('Provide both asset code and issuer.');
  const read = () => (code ? issuedSnapshot(wallet, code, issuer) : nativeSnapshot(wallet));
  const opening = await read();
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2200));
    const closing = await read();
    if (opening.ledger === closing.ledger) continue;
    const report = await recent(wallet, closing.ledger, closing.ledger - opening.ledger);
    const native = (s) => ({ wallet: s.wallet, ledger: s.ledger, units: s.nativeUnits ?? s.units });
    const checks = { native: verifyNative(report, native(opening), native(closing)) };
    if (code) checks.issued = verifyIssued(report, opening, closing);
    return exportReport({ ...report, ...checks });
  }
  throw new Error('No new testnet ledger. Try again.');
}

export function exportReport(report) {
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
    toJson({
      report,
      csv,
      exceptionsCsv: toCsv(report.exceptions, [
        'postingKey',
        'hash',
        'asset',
        'suspenseUnits',
        'reason',
      ]),
    }),
  );
}
