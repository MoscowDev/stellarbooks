# StellarBooks SDK · alpha

Read a public **testnet** G account from a Node ESM application. No signing keys or database required.
Install with `npm install @stellarbooks-dev/sdk@alpha` in a Node.js ESM project. Set `PUBLIC_ACCOUNT` to a public testnet address.

```js
import { nativeSnapshot, recent, toJson } from '@stellarbooks-dev/sdk';

const wallet = process.env.PUBLIC_ACCOUNT;
const tip = await nativeSnapshot(wallet);
const report = await recent(wallet, tip.ledger, 5);
console.log(toJson(report));
```

For offline use, call `inspect([capture(metadataXdr)], wallet)` with base64 testnet LedgerCloseMeta.
Run `node examples/evidence.mjs` from the repository root to exercise all captured ledgers.

- `recent` accepts one to ten consecutive ledgers. Balances are movements from zero within the interval.
- `matched` compares journal movement to changes decoded from the same metadata. An empty interval of wallet activity reports false. Check suspense separately.
- `verifyNative(report, opening, closing)` compares XLM with two snapshots from `nativeSnapshot`. Read the first immediately before the range and the second at its end. Both must belong to the tracked wallet. Existing accounts only. RPC state is trusted and may come from the same provider.
- SAC transfers, mint, burn and clawback use the emitting contract's network-derived identity. For custom SEP-41 tokens pass an explicit list of trusted testnet contract addresses to `capture(metadataXdr, [contractId])` or `recent(wallet, end, 5, undefined, [contractId])`. Report `eventOnly` totals separately. They have no independent contract storage observations and are excluded from `matched`. All quantities are raw minor units.
- `matchFactoringPayout(report, invoice, txHash, liquidityPool, asset)` returns the source and posting keys for an unambiguous LiquiVault merchant payout. Decode the invoice event from the configured escrow. Check the pool allocation references that escrow, merchant and principal in the same transaction. Pass the configured pool as the payment sender. Persist matched keys in your application to prevent reusing a payment.
- The default freelancer template is illustrative. Review business classifications and suspense before relying on a report.
- JSON quantities are decimal strings. CSV uses the reports package's spreadsheet escaping by default.

To prepare offline distribution, run `pnpm --filter @stellarbooks-dev/core --filter @stellarbooks-dev/reports --filter @stellarbooks-dev/stellar-ingest --filter @stellarbooks-dev/sdk pack --pack-destination <absolute-directory>` after building. Install all four tarballs together in a clean ESM project with access to the Stellar SDK dependency. No registry publication is implied.

## Live issued balances

Call `issuedSnapshot(wallet, code, issuer)` twice across a ledger close. For a gap of 1 to 10 ledgers, call `recent(wallet, closing.ledger, closing.ledger - opening.ledger)` and pass the report to `verifyIssued(report, opening, closing)`. Retry if both samples have the same height. Use the same trusted testnet RPC URL throughout. Each snapshot reads both keys together. The provider supplies the network and state without an independent cryptographic proof.

A missing trustline returns null units and produces a null difference and a failed match. Zero is a measured balance. Difference equals opening plus journal movement minus closing in exact minor units. The offline test replays account and USDC trustline XDR recorded at testnet ledger 6439107.

The returned `nativeUnits` field holds the XLM balance read at that same height. For exception review, `inspect` exposes `exceptions` with the posting key, transaction hash, asset, signed suspense units and reason. Join by posting key because one transaction can have multiple entries.

## Optional Testnet attestations in alpha.2

Call accountingStatement(report) on an inspect result, then await accountingCommitment(statement). Keep the statement private. Use a location with contract, publisher, start and end. getCheckpoint(location) returns the digest and publication ledger or null. verifyCheckpoint(location, statement) compares locally. Read failures throw.

After CLI registration, prepareCheckpoint(location, statement) returns an unsigned Testnet transaction. publishCheckpoint(location, statement, sign) passes unsigned XDR and the Testnet passphrase to your signer. Review the contract, method, arguments and fees before signing. Return signed XDR. Check the returned hash with RPC getTransaction until final success before relying on the checkpoint. See [the protocol and demo](https://github.com/MoscowDev/stellarbooks/blob/main/docs/ATTESTATION.md).
