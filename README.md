# StellarBooks

StellarBooks turns Stellar payments, swaps, fees and supported SEP-41 and Stellar Asset Contract transfers into balanced journal entries. Wallet builders, merchants and finance teams can trace each posting to ledger metadata, reconcile movements by asset and export exact minor units.

[Explorer](https://moscowdev.github.io/stellarbooks/) · [SDK](https://www.npmjs.com/package/@stellarbooks-dev/sdk) · [API](https://moscowdev.github.io/stellarbooks/api/) · [Published alpha](https://github.com/MoscowDev/stellarbooks/releases/tag/v0.1.0-alpha.2)

## Verify a real exchange

The captured wallet spent 5 XLM, received 3.5768014 USDC and paid 100 stroops. Stellar ledger metadata supplies the transaction effects. Soroban lets the publisher pin one trial balance digest per ledger interval so another party can detect later edits.

```mermaid
flowchart LR
  A[Stellar ledger XDR] --> B[Events and wallet changes]
  B --> C[Balanced journal]
  C --> D[Trial balance and reconciliation]
  C --> E[Optional append-only PostgreSQL]
  D --> F[Local SHA-256]
  F -->|Signed digest| G[Soroban Testnet]
  G -->|Read checkpoint| H[Independent comparison]
  F --> H
```

Testnet contract `CA3YZOLBZGKP7YDDA2YYRSJ6VYPLEVUAJLLFBJUVPAQF3QKTV3A7WY3A` · [Published checkpoint](https://stellar.expert/explorer/testnet/tx/14ab10e0055dd98c3a74038b95f61342028858114d046ad4fcebb910f34aed63)

Use Node 22.13+ and pnpm 11.17.0 from this checkout. No signing key is needed.

```sh
pnpm install --frozen-lockfile
pnpm run build
node examples/attest.mjs CA3YZOLBZGKP7YDDA2YYRSJ6VYPLEVUAJLLFBJUVPAQF3QKTV3A7WY3A GA6EGXI7HIO36ZJ5VOS2K2PACM7SNFNHU5RTSIXUUBKAECLPAY5CSRUV
pnpm run explorer
```

Open http://127.0.0.1:4173 and choose **Accounting attestations**. Verify `dist/statement.json`, then `dist/modified.json`. The second differs by one minor unit. [Deployment, serialization and trust model](docs/ATTESTATION.md).

## Reconcile a LiquiVault payout

[Replay invoice 1](docs/INTEGRATIONS.md#liquivault) from Stellar Testnet ledger 6434502. The escrow emitted the invoice event and the pool paid the merchant 9,785.6200216 LVTEST. StellarBooks matched the transfer to one existing posting and accounted for the network fee separately. The replay uses captured public data and requires no signing key.

## Quick start

Install the published SDK with `npm install @stellarbooks-dev/sdk@alpha`. The attestation API requires 0.1.0-alpha.2 or later. See the [SDK guide](packages/sdk/README.md) and [CLI](packages/cli/README.md).

Run `pnpm run check`, `node explorer/smoke.mjs` and `pnpm run build:pages`. In `contracts/attestation` run `cargo test --locked --lib` and `stellar contract build`. See [verification](docs/VERIFICATION.md), [accounting walkthrough](docs/ACCOUNTING-GUIDE.md), [accounting rules](docs/ACCOUNTING-RULES.md) and [contributing](CONTRIBUTING.md). Include a replay case with accounting changes. Report vulnerabilities through [security guidance](SECURITY.md).

## Limits

Review suspense and classification choices before relying on a report. The digest covers the trial statement only. Publication establishes integrity under a publisher key and cannot establish business identity, accuracy or completeness. Testnet can reset and RPC providers must be trusted. No custody or private keys in the explorer.

[MIT license](LICENSE)
