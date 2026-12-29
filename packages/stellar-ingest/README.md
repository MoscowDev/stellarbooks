# @stellarbooks-dev/stellar-ingest

Decodes Stellar ledger close metadata and classifies it into economic events for StellarBooks.

## Reading ledgers

```ts
import { Networks } from '@stellar/stellar-sdk';
import { RpcLedgerSource, extractEvents } from '@stellarbooks-dev/stellar-ingest';

const source = new RpcLedgerSource({
  rpcUrl: 'https://soroban-testnet.stellar.org',
  network: 'testnet',
  networkPassphrase: Networks.TESTNET,
});
for await (const ledger of source.ledgers(start, end)) {
  const events = extractEvents(ledger, new Set(['G...your wallet']));
}
```

`RpcLedgerSource` checks the server's network passphrase, reads contiguous ledgers with
`getLedgers`, and rejects gaps, ranges beyond the RPC tip, and RPC fields that disagree with the
close metadata. Plain RPC keeps only recent history; see [ADR-0003](../../docs/adr/0003-ingestion-source.md).

Every page must begin at the next requested sequence. A response beginning before or after that
sequence fails before metadata decoding, with both the expected and received numbers in the error.

`decodeLedger(metadata, network, networkPassphrase)` decodes every transaction in one ledger: fee
payer (outer source for fee-bumps), `feeCharged`, success, memo, operations with details, and the
balance deltas of every account and trustline. It checks that the fee payer's fee changes net to
exactly `-feeCharged`. See [STELLAR-MAPPING.md](../../docs/STELLAR-MAPPING.md).

`classifyTransaction` and `extractEvents` turn records into events for tracked wallets. The
[whole-ledger example](../../examples/whole-ledger.mjs) runs the full pipeline offline. Changes the
classifier cannot explain, such as unclassified offer fills, become
`unclassified_change` events for the suspense account. They are never dropped.

## Lower-level helpers

- `inspectLedgerHeader(metadata)` returns the sequence, close time, hash, protocol version and
  transaction result hashes in apply order.
- `matchLedgerTransactions(metadata, networkPassphrase)` joins envelopes with their results in apply
  order and rejects missing or duplicate entries.
- `decodeNativePayment(...)` is the earlier single-payment decoder used by the
  [offline example](../../examples/raw-payment.mjs).

## Limits

Unexplained XLM and trustline changes from unsupported contract events, offer fills and claims go to suspense. Custom token balances in contract storage are outside this check. See
[ACCOUNTING-RULES.md](../../docs/ACCOUNTING-RULES.md) and [Q-034](../../docs/OPEN-QUESTIONS.md).

## Testing against testnet

Set `STELLARBOOKS_TESTNET_RPC_URL` to run `test/rpc-source.testnet.test.ts`, which reads recent
public ledgers (20 by default, or `STELLARBOOKS_TESTNET_LEDGERS`). It uses no keys. CI runs it on a
schedule (`.github/workflows/testnet.yml`).

Licensed under MIT. See [LICENSE](../../LICENSE).

## Opt-in Soroban token events

Pass `{ sacTransfers: true, sep41Contracts: [trustedContractId] }` as the fourth argument to `decodeLedger` or set the options on `RpcLedgerSource`. Either option works independently. Start a new book or rebuild from the beginning when upgrading the decoder or changing the allowlist. Changes to decoded event order can affect posting keys.

Successful single host invocations with v3 or v4 metadata support transfer, mint, burn and clawback. SAC labels must match the network-derived contract ID. Custom tokens use [SEP-41](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md) topics and the configured contract ID. Amounts are positive i128 values or the i128 amount field of a symbol-keyed map. The decoder tracks base G accounts and does not attribute muxed subaccounts. Self-transfers and contract-only activity are excluded. Classic operations retain their own classification. Custom token amounts come from events alone and require a trusted emitter.
