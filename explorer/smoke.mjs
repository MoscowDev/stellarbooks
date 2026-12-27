import assert from 'node:assert/strict';
import { once } from 'node:events';
import { server } from './server.mjs';
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const route of ['/', '/style.css', '/app.mjs'])
    assert.equal((await fetch(url + route)).status, 200);
  for (const sample of ['Exchange', 'Payment', 'Soroban', 'Review', 'Merchant']) {
    const res = await fetch(url + '/report?sample=' + sample);
    assert.equal(res.status, 200);
    const { report, csv, exceptionsCsv } = await res.json();
    assert.equal(report.matched, true);
    assert.ok(report.entries.length && csv.includes(report.walletLedger[0].postingKey));
    assert.ok(report.entries.every((e) => e.source.txHash.length === 64));
    if (sample === 'Soroban') assert.ok(report.events.some((e) => e.via === 'contract_transfer'));
    assert.equal(report.exceptions.length, report.suspense);
    if (sample === 'Review') {
      assert.equal(report.entries[0].source.txIndex, 7);
      assert.equal(report.exceptions[0].suspenseUnits, '-5000000');
      assert.ok(exceptionsCsv.includes(report.entries[0].source.txHash));
    } else assert.equal(report.suspense, 0);
    if (sample === 'Merchant') {
      assert.equal(report.synthetic, true);
      assert.ok(report.invoice.sourceKey);
      assert.equal(report.issued.expected, '750000000');
      assert.equal(report.native.expected, '1099999900');
      assert.ok(report.native.matched && report.issued.matched);
    }
    console.log(sample, report.entries.length, 'postings,', report.suspense, 'in suspense');
  }
  assert.equal((await fetch(url + '/report?sample=constructor')).status, 400);
} finally {
  server.close();
}
