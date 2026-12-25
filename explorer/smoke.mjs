import assert from 'node:assert/strict';
import { once } from 'node:events';
import { server } from './server.mjs';
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const route of ['/', '/style.css', '/app.mjs'])
    assert.equal((await fetch(url + route)).status, 200);
  for (const sample of ['Exchange', 'Payment', 'Soroban']) {
    const res = await fetch(url + '/report?sample=' + sample);
    assert.equal(res.status, 200);
    const { report, csv } = await res.json();
    assert.equal(report.matched, true);
    assert.ok(report.entries.length && csv.includes(report.walletLedger[0].postingKey));
    assert.ok(report.entries.every((e) => e.source.txHash.length === 64));
    if (sample === 'Soroban') assert.ok(report.events.some((e) => e.via === 'contract_transfer'));
    console.log(sample, report.entries.length, 'postings,', report.suspense, 'in suspense');
  }
  assert.equal((await fetch(url + '/report?sample=constructor')).status, 400);
} finally {
  server.close();
}
