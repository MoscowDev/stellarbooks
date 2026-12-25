# StellarBooks SDK · alpha

Read a public **testnet** G account from a Node ESM application. No signing keys or database required.
The SDK is a workspace package. Run `pnpm install --frozen-lockfile` and `pnpm run build` from the repository root.
From a workspace depending on `@stellarbooks/sdk`, use the following pattern.

```js
import { nativeSnapshot, recent, toJson } from '@stellarbooks/sdk';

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
- Supported SAC transfers use the emitting contract's network-derived identity. Custom SEP-41 tokens and contract storage balances are outside this check.
- The default freelancer template is illustrative. Review business classifications and suspense before relying on a report.
- JSON quantities are decimal strings. CSV uses the reports package's spreadsheet escaping by default.

To prepare offline distribution, run `pnpm --filter @stellarbooks/core --filter @stellarbooks/reports --filter @stellarbooks/stellar-ingest --filter @stellarbooks/sdk pack --pack-destination <absolute-directory>` after building. Install all four tarballs together in a clean ESM project with access to the Stellar SDK dependency. No registry publication is implied.
