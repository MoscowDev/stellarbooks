const $ = (s) => document.querySelector(s);
const view = $('#view');
let current,
  tab = 'Journal';
function node(tag, text, parent = view) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function table(rows, cols, parent = view) {
  if (!rows.length) return node('p', 'No activity in this interval.', parent);
  const t = node('table', '', parent);
  const h = node('tr', '', t);
  for (const c of cols) node('th', c, h);
  for (const r of rows) {
    const tr = node('tr', '', t);
    for (const c of cols) node('td', r[c], tr);
  }
}
function render() {
  const r = current.report;
  view.replaceChildren();
  for (const b of document.querySelectorAll('#tabs button'))
    b.setAttribute('aria-pressed', b.textContent === tab);
  switch (tab) {
    case 'Journal':
      if (!r.entries.length) node('p', 'No postings in this interval.');
      for (const [i, e] of r.entries.entries()) {
        const d = node('details', '');
        d.open = i === 0;
        node('summary', e.description, d);
        const link = node('a', e.source.txHash, d);
        link.href = 'https://stellar.expert/explorer/testnet/tx/' + e.source.txHash;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        table(
          e.lines.map((l) => ({
            account: l.account,
            asset: l.amount.asset,
            debit: BigInt(l.amount.units) > 0n ? l.amount.units : '—',
            credit: BigInt(l.amount.units) < 0n ? String(-BigInt(l.amount.units)) : '—',
          })),
          ['account', 'asset', 'debit', 'credit'],
          d,
        );
      }
      break;
    case 'Trial balance':
      table(r.trial, ['account', 'asset', 'debit', 'credit']);
      break;
    case 'Wallet ledger':
      table(r.walletLedger, ['description', 'asset', 'debit', 'credit', 'balance']);
      break;
    case 'Reconciliation':
      node('h3', 'Journal vs decoded changes');
      node('p', 'Both sides use the same ledger metadata. Difference = journal − observed.');
      table(r.movement, ['asset', 'journal', 'observed', 'difference']);
      if (r.native) {
        node('h3', 'Independent XLM account check');
        const n = r.native;
        table(
          [
            {
              opening: n.opening.units,
              expected: n.expected,
              closing: n.closing.units,
              difference: n.difference,
            },
          ],
          ['opening', 'expected', 'closing', 'difference'],
        );
      } else node('p', 'Independent account snapshots are available in live mode only.');
      break;
    case 'Events':
      node('pre', JSON.stringify(r.events, null, 2));
  }
}
async function load(query, sample) {
  $('article').hidden = true;
  $('#status').textContent = sample
    ? 'Reading captured testnet ledger…'
    : 'Waiting for a testnet ledger to close…';
  const controls = document.querySelectorAll('button,input');
  controls.forEach((c) => (c.disabled = true));
  try {
    if (import.meta.env?.PROD && !sample) {
      const { watch } = await import('./watch.mjs');
      current = await watch(query.wallet);
    } else {
      const res = await fetch(
        import.meta.env?.PROD ? './' + sample + '.json' : '/report?' + new URLSearchParams(query),
      );
      if (!res.ok)
        throw new Error('Unable to load report. Check the testnet address and RPC availability.');
      current = await res.json();
    }
    const r = current.report;
    $('#title').textContent =
      (sample ? sample + ' · Captured' : 'Live') +
      ' #' +
      r.start +
      (r.end === r.start ? '' : ' – ' + r.end);
    $('#address').textContent = r.wallet + ' · ' + r.closed;
    $('#stats').replaceChildren();
    for (const [label, value] of [
      ['Journal entries', r.entries.length],
      ['Assets', r.movement.length],
      ['In suspense', r.suspense],
      ['Decoded changes', r.matched ? 'Match' : r.movement.length ? 'Mismatch' : 'No activity'],
      ...(r.native ? [['XLM snapshots', r.native.matched ? 'Match' : 'Mismatch']] : []),
    ]) {
      node('b', value, node('div', label, $('#stats')));
    }
    for (const b of document.querySelectorAll('nav button'))
      b.setAttribute('aria-pressed', b.textContent === sample);
    render();
    $('article').hidden = false;
    $('#status').textContent = '';
  } catch (e) {
    $('#status').textContent = e.message;
  } finally {
    controls.forEach((c) => (c.disabled = false));
  }
}
for (const b of document.querySelectorAll('nav button'))
  b.onclick = () => load({ sample: b.textContent }, b.textContent);
for (const b of document.querySelectorAll('#tabs button'))
  b.onclick = () => {
    tab = b.textContent;
    render();
  };
$('form').onsubmit = (e) => {
  e.preventDefault();
  load({ wallet: $('input').value });
};
for (const ext of ['json', 'csv'])
  $('#' + ext).onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([ext === 'csv' ? current.csv : JSON.stringify(current.report, null, 2)], {
        type: ext === 'csv' ? 'text/csv' : 'application/json',
      }),
    );
    a.download = 'stellarbooks-' + current.report.end + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
load({ sample: 'Exchange' }, 'Exchange');
