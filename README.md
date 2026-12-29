# StellarBooks

[![CI](https://github.com/MoscowDev/stellarbooks/actions/workflows/ci.yml/badge.svg)](https://github.com/MoscowDev/stellarbooks/actions/workflows/ci.yml)
[![Testnet](https://github.com/MoscowDev/stellarbooks/actions/workflows/testnet.yml/badge.svg)](https://github.com/MoscowDev/stellarbooks/actions/workflows/testnet.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

StellarBooks turns Stellar payments, swaps, fees and supported Soroban token transfers into
balanced journal entries. Trace a transaction through the ledger, export exact amounts and
compare journal movements with account changes. The alpha TypeScript library and browser
explorer use public data and need no secret keys.

[Download the alpha release](https://github.com/MoscowDev/stellarbooks/releases/tag/v0.1.0-alpha.1) | [Search the API](https://moscowdev.github.io/stellarbooks/api/) | [Watch the two-minute demo](https://github.com/MoscowDev/stellarbooks/releases/download/v0.1.0-alpha.1/StellarBooks-demo.mp4)

## Follow one exchange from Stellar to the books

[Open the explorer](https://moscowdev.github.io/stellarbooks/) and expand the exchange in **Journal**.
The captured testnet wallet spent **5 XLM**, received **3.5768014 USDC** and paid **100 stroops**.
The transaction hash tells you which entries belong together. The conversion account lets you
check that each asset balances independently, without treating XLM and USDC as interchangeable.

| Movement      | Debit              | Credit            |         Amount |
| ------------- | ------------------ | ----------------- | -------------: |
| Network fee   | Fee expense (6900) | Wallet (1100)     |  0.0000100 XLM |
| XLM sent      | Conversion (3900)  | Wallet (1100)     |          5 XLM |
| USDC received | Wallet (1100)      | Conversion (3900) | 3.5768014 USDC |

![Exchange journal showing the fee and both asset movements in minor units, linked to the same testnet hash](docs/exchange.png)

**Try a two-minute review.** Switch to **Review**, select the exception hash and find the
offsetting suspense line. Can you tell why a balanced transaction still needs review?
[Share what you found](https://github.com/MoscowDev/stellarbooks/issues/new?template=sdk-feedback.md)
including where you got stuck or what you would need for your integration. Use public examples only.

**Contribute** by picking a [first issue](https://github.com/MoscowDev/stellarbooks/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)
or browsing [all open tasks](https://github.com/MoscowDev/stellarbooks/issues). See the [contributor guide](CONTRIBUTING.md) for setup and checks.

## Read one public mainnet ledger

After building, run `node examples/mainnet.mjs` to inspect the first fee payer two ledgers behind the RPC tip. Supply `node examples/mainnet.mjs PUBLIC_G_ADDRESS LEDGER_NUMBER` to select a wallet and height within the provider's retention window. The example requests a whole ledger and filters locally. It checks the network passphrase before decoding and prints a journal, trial balance and suspense count. It cannot sign or submit transactions.

The default provider is https://mainnet.sorobanrpc.com from the [Stellar provider list](https://developers.stellar.org/docs/data/apis/rpc/providers). Set `STELLARBOOKS_MAINNET_RPC_URL` to choose another trusted HTTPS provider. An empty report can mean the wallet had no activity. This example does not verify account snapshots. The browser explorer and SDK snapshot helpers remain testnet-only.

## Try the explorer

[Launch the public explorer](https://moscowdev.github.io/stellarbooks/) · [Build the SDK](packages/sdk/README.md) · [Integration examples](docs/INTEGRATIONS.md)

The explorer includes four captured examples and a simulated merchant. Live queries run in your browser and send your public
account to the Stellar testnet RPC provider. For local development follow the steps below.

With Node 22.13+ and pnpm 11 installed, run

```sh
pnpm install --frozen-lockfile
pnpm run explorer
```

Open [localhost](http://127.0.0.1:4173). Select **Soroban**, expand a journal entry and open
**Reconciliation**. The examples work offline after installation.

- **Review** opens a captured USDC suspense posting in ledger 5919620. Download the exceptions CSV or select its hash to focus the corresponding journal entry. The signed amount belongs to the suspense account.
- **Merchant** simulates invoice INV-100, a 100 USDC payment, a partial exchange and a fee. Compare both closing balances and export the report as JSON. No funds move.
- **Live** requires a public testnet G address. Enter a code and the exact issuer to check both XLM and the trustline. The provider supplies both balances at each ledger boundary. A missing trustline gives no verdict. A zero balance is a valid observation. A different issuer identifies a different asset. RPC errors stop the check. No historical proof is implied.

Run `node explorer/smoke.mjs` after building to check all examples. See the [verification guide](docs/VERIFICATION.md) for benchmarks and independent accounting checks.

**Reproduce the evidence** with `node examples/evidence.mjs` after building. Across twelve captured testnet
ledgers and 285 transactions, 431 single-wallet intervals produced 599 entries including 5 in suspense.
All 431 matched decoded movements. This measures bookkeeping consistency, not independent chain state
or business classification accuracy. See the [SDK guide](packages/sdk/README.md).

## How it works

```mermaid
flowchart LR
  A[Stellar RPC or captured ledger] --> B[Decode transactions and balance changes]
  B --> C[Classify economic events]
  C --> D[Balance journal entries per asset]
  D --> E[Reports and exports]
  D --> F[Append-only PostgreSQL journal]
```

- **Exact money.** Amounts are `bigint` minor units (stroops for XLM), never floating point.
- **Balanced by construction.** Every entry balances per asset, checked in code and in PostgreSQL.
- **Append-only and replayable.** Entries are never edited; corrections are reversing entries.
  Each entry has a deterministic posting key, so replaying a ledger posts nothing twice.
- **Visible exceptions.** Unexplained account and trustline deltas go to suspense for review.

## Quick start

### Install the alpha in an existing Node.js ESM project

Download the four `.tgz` files and `SHA256SUMS` from the
[GitHub release](https://github.com/MoscowDev/stellarbooks/releases/tag/v0.1.0-alpha.1).
Verify the checksums and run this in the directory containing the archives.

```sh
npm install ./stellarbooks-core-0.1.0-alpha.1.tgz ./stellarbooks-reports-0.1.0-alpha.1.tgz ./stellarbooks-stellar-ingest-0.1.0-alpha.1.tgz ./stellarbooks-sdk-0.1.0-alpha.1.tgz
node --input-type=module -e "import { inspect } from '@stellarbooks/sdk'; console.log(typeof inspect)"
```

Expect `function`. Follow the [SDK example](packages/sdk/README.md) to read a public testnet account.

### Build from source

Requires Node.js 22.13 or later and pnpm 11 to develop (the packages themselves declare Node.js
22.12 or later). The packages are not published to npm yet, so use
them from this repository:

```sh
pnpm install --frozen-lockfile
pnpm run build
node examples/whole-ledger.mjs
```

[`whole-ledger.mjs`](examples/whole-ledger.mjs) decodes all 25 transactions of a captured
testnet ledger, books three wallets' activity (a payment, a swap and a Soroban call), prints a
trial balance, and checks that every wallet balance in the journal equals its change on chain.
It runs offline.

Other runnable examples:

- `node examples/payment-reference.mjs` matches one captured XLM payment against two alternative
  synthetic instructions, a merchant invoice and a payroll payout. It prints two source keys and
  rejects duplicate, ambiguous and mismatched receipts. Replay protection is in memory only.

- `node examples/raw-payment.mjs` books a single captured XLM payment and reconciles it against a
  balance snapshot. Add `--custom-rule` to see a custom mapping rule.
- `node packages/cli/dist/bin.js demo --mismatch` shows a one-stroop reconciliation mismatch and
  exits with status 1.

## Use it in code

The snippet below reads live ledgers. It also needs `@stellar/stellar-sdk` (for `Networks`) in
your application.

```ts
import { Networks } from '@stellar/stellar-sdk';
import { freelancerTemplate, mapEvents } from '@stellarbooks/core';
import { trialBalance } from '@stellarbooks/reports';
import { RpcLedgerSource, extractEvents } from '@stellarbooks/stellar-ingest';

const tracked = new Set(['G...']); // the wallets you keep books for
const { chart, ruleSet } = freelancerTemplate();
const source = new RpcLedgerSource({
  rpcUrl: 'https://soroban-testnet.stellar.org',
  network: 'testnet',
  networkPassphrase: Networks.TESTNET,
});

for await (const ledger of source.ledgers(startLedger, endLedger)) {
  const { entries, unmatched, failures } = mapEvents(extractEvents(ledger, tracked), ruleSet, {
    chart,
    trackedWallets: tracked,
  });
  // Post `entries` with @stellarbooks/storage-postgres, or report on them directly:
  console.log(trialBalance(entries));
}
```

Built-in chart-of-accounts templates cover freelancer, merchant and payroll books, and
`extendRuleSet` adds your own rules ahead of them. See the
[accounting rules](docs/ACCOUNTING-RULES.md) for what each Stellar operation becomes.

## What works today

| Package                                                   | Available                                                                                                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`sdk`](packages/sdk/README.md)                           | Testnet wallet reports, bounded RPC reads and native snapshot checks                                                                                                                             |
| [`core`](packages/core/README.md)                         | Exact amounts and asset IDs, chart-of-accounts templates, mapping rules, per-asset journal validation, deterministic keys, reversing entries, reconciliation against a balance snapshot          |
| [`stellar-ingest`](packages/stellar-ingest/README.md)     | Whole-ledger decoding from RPC: fees (fee-bumps, failed transactions, Soroban refunds), memos, muxed IDs, and every account and trustline balance change. Classification of the operations below |
| [`storage-postgres`](packages/storage-postgres/README.md) | Migrations, idempotent posting with atomic checkpoints, database-enforced balancing and immutability, and period cutoffs checked by the repository                                               |
| [`reports`](packages/reports/README.md)                   | General ledger, trial balance, account statements, balance snapshots, CSV and JSON export, exact valuation with recorded rate provenance                                                         |
| [`cli`](packages/cli/README.md)                           | Offline demo, capture inspection, registration, trial balance and reconciliation                                                                                                                 |

Classified today: payments (including muxed addresses), account creation and merge, path payments
to self and verified transfers to other accounts, claimable-balance creation, clawbacks and liquidity-pool deposits. Fees are booked for
every transaction, including failed ones.

## Current limits

- **Not classified yet:** Offer fills and
  claimable-balance claims. Unexplained account and trustline changes go to suspense. Custom
  token balances held in contract storage are outside the observed changes.
- **Not built yet:** closing journal entries, persisted reconciliation runs and price quotes, and
  arbitrary historical balance proofs.
- **History:** plain Stellar RPC keeps only recent ledgers. Full backfills need a provider with
  longer retention ([ADR-0003](docs/adr/0003-ingestion-source.md)).
- StellarBooks is unaudited, pre-alpha software. It provides no tax, accounting or legal advice.

See the [roadmap](docs/ROADMAP.md) for what comes next.

## How it is verified

- **Unit and property-based tests** for the accounting invariants: entries always balance, replay is
  deterministic, and reversals net to zero.
- **Real ledgers:** ten unmodified testnet ledgers are committed under [`fixtures/`](fixtures/README.md),
  with exact assertions cross-checked between operation data and ledger-entry changes.
- **Live testnet:** a [scheduled job](.github/workflows/testnet.yml) books every wallet in recent
  testnet ledgers and requires zero mapping failures and an exact match with on-chain changes.
- **PostgreSQL 15 and 18** integration tests run in CI, along with typecheck, lint, formatting,
  generated API docs and a dependency audit.

Run the main checks locally with `pnpm run check`, and the dependency audit with `pnpm run audit`. The
[PostgreSQL guide](packages/storage-postgres/README.md) explains the database test.

## Documentation

| If you want to…                       | Read                                                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Understand the design                 | [Architecture](docs/ARCHITECTURE.md), [domain model](docs/DOMAIN-MODEL.md), [decision records](docs/adr/)                                    |
| Know how Stellar data becomes entries | [Stellar mapping](docs/STELLAR-MAPPING.md), [accounting rules](docs/ACCOUNTING-RULES.md)                                                     |
| Look up an API                        | Run `pnpm run docs:api` and open `docs/api/index.html`                                                                                       |
| Contribute                            | [Contributing guide](CONTRIBUTING.md), [roadmap](docs/ROADMAP.md), [issue drafts](issues-backlog/), [open questions](docs/OPEN-QUESTIONS.md) |
| Review the Stellar Wave submission    | [Submission notes](docs/WAVE-SUBMISSION.md)                                                                                                  |
| See related projects                  | [Prior art](docs/prior-art.md)                                                                                                               |

## Security and conduct

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Everyone taking part
agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © StellarBooks contributors
