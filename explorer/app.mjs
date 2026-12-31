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
function outcome(n) {
  return n.opening.units === null || n.closing.units === null
    ? 'Missing trustline'
    : n.matched
      ? 'Match'
      : 'Mismatch';
}
function download(data, filename, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: mime }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function render() {
  const r = current.report;
  view.replaceChildren();
  for (const b of document.querySelectorAll('#tabs button'))
    b.setAttribute('aria-pressed', b.textContent === tab);
  if (r.synthetic) {
    node('h3', 'Synthetic example / Invoice ' + r.invoice.id + ' matched');
    node(
      'p',
      'Received 100 USDC. Exchanged 25 USDC for 100 XLM and paid a 0.0000100 XLM fee. Starting with 10 XLM, the merchant closes with 109.9999900 XLM and 75 USDC. All transactions and snapshots are simulated.',
    );
  }
  switch (tab) {
    case 'Journal':
      if (!r.entries.length) node('p', 'No postings in this interval.');
      for (const [i, e] of r.entries.entries()) {
        const d = node('details', '');
        d.open = i === 0;
        node('summary', e.description, d);
        const link = node(r.synthetic ? 'code' : 'a', e.source.txHash, d);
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
        node('h3', r.synthetic ? 'Simulated balance checks' : 'Independent RPC snapshots');
        node(
          'p',
          'Opening ledger ' +
            r.native.opening.ledger +
            ' to closing ledger ' +
            r.native.closing.ledger,
        );
        table(
          [r.native, r.issued].filter(Boolean).map((n) => ({
            asset: n.opening.asset ?? 'XLM',
            opening: n.opening.units ?? 'Missing',
            expected: n.expected ?? 'Unavailable',
            closing: n.closing.units ?? 'Missing',
            difference: n.difference ?? 'Unavailable',
            status: outcome(n),
          })),
          ['asset', 'opening', 'expected', 'closing', 'difference', 'status'],
        );
      } else node('p', 'Independent account snapshots are available in live mode only.');
      break;
    case 'Exceptions':
      if (!r.exceptions.length) {
        node('p', 'No suspense postings in this interval.');
        break;
      }
      node(
        'p',
        'Signed amounts below are on the suspense side of each entry. Select a transaction to inspect its journal lines.',
      );
      node('button', 'Download exceptions CSV').onclick = () =>
        download(current.exceptionsCsv, 'exceptions-' + r.end + '.csv', 'text/csv');
      for (const x of r.exceptions) {
        node('h3', x.reason);
        node('p', x.suspenseUnits + ' | ' + x.asset);
        node('button', x.hash).onclick = () => {
          tab = 'Journal';
          render();
          const target =
            view.querySelectorAll('details')[
              r.entries.findIndex((e) => e.postingKey === x.postingKey)
            ];
          target.open = true;
          target.querySelector('summary').focus();
          target.scrollIntoView({ block: 'center' });
        };
      }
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
  const controls = document.querySelectorAll(
    'main > section:first-child button, main > section:first-child input, article button',
  );
  controls.forEach((c) => (c.disabled = true));
  try {
    if (import.meta.env?.PROD && !sample) {
      const { watch } = await import('./watch.mjs');
      current = await watch(query.wallet, query.code, query.issuer);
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
      (sample ? sample + (r.synthetic ? ' / Simulated' : ' / Captured') : 'Live') +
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
      ...(r.issued
        ? [[r.issued.opening.asset.split(':')[1] + ' trustline', outcome(r.issued)]]
        : []),
      ...(r.native ? [['XLM snapshots', r.native.matched ? 'Match' : 'Mismatch']] : []),
    ]) {
      node('b', value, node('div', label, $('#stats')));
    }
    for (const b of document.querySelectorAll('nav button'))
      b.setAttribute('aria-pressed', b.textContent === sample);
    tab =
      sample === 'Review' ? 'Exceptions' : sample && !r.synthetic ? 'Journal' : 'Reconciliation';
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
  const query = Object.fromEntries(new FormData(e.target));
  if (Boolean(query.code) !== Boolean(query.issuer) || query.wallet === query.issuer) {
    $('#status').textContent = 'Enter both code and issuer. Issuer must differ from the wallet.';
    return;
  }
  load(query);
};
for (const ext of ['json', 'csv'])
  $('#' + ext).onclick = () => {
    download(
      ext === 'csv' ? current.csv : JSON.stringify(current.report, null, 2),
      'stellarbooks-' + current.report.end + '.' + ext,
      ext === 'csv' ? 'text/csv' : 'application/json',
    );
  };
load({ sample: 'Exchange' }, 'Exchange');

const attestation = () =>
  import.meta.env?.PROD
    ? import('../packages/sdk/dist/attestation.js')
    : import(/* @vite-ignore */ '/attestation.mjs');
const lookup = $('#lookup'),
  result = $('#result');
lookup.oninput = () => {
  result.textContent = '';
};
lookup.onsubmit = async (e) => {
  e.preventDefault();
  const { contract, publisher, start, end, statement } = Object.fromEntries(new FormData(lookup));
  const loc = { contract, publisher, start: Number(start), end: Number(end) };
  const fields = Array.from(lookup.elements);
  fields.forEach((el) => (el.disabled = true));
  result.textContent = 'Reading Testnet checkpoint...';
  try {
    const { getCheckpoint, accountingCommitment } = await attestation();
    const record = await getCheckpoint(loc);
    if (!record) {
      result.textContent = 'No checkpoint for this publisher and period.';
      return;
    }
    let message =
      'Ledgers ' + start + ' to ' + end + ' | Published at ' + record.ledger + '\n' + record.digest;
    if (statement.name) {
      if (statement.size > 5000000) throw Error('Choose a statement under 5 MB.');
      const report = JSON.parse(await statement.text());
      const valid =
        report.start === loc.start &&
        report.end === loc.end &&
        (await accountingCommitment(report)) === record.digest;
      message += '\n' + (valid ? 'Valid - statement matches.' : 'Invalid - statement differs.');
    }
    result.textContent = message;
  } catch (err) {
    result.textContent = 'Could not verify. ' + err.message;
  } finally {
    fields.forEach((el) => (el.disabled = false));
  }
};
$('#statement').onclick = async () => {
  try {
    const { accountingStatement } = await attestation();
    const res = await fetch(import.meta.env?.PROD ? './Exchange.json' : '/report?sample=Exchange');
    const { report } = await res.json();
    download(
      JSON.stringify(accountingStatement(report), null, 2),
      'statement.json',
      'application/json',
    );
  } catch (err) {
    result.textContent = err.message;
  }
};
