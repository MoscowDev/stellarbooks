# @stellarbooks/cli

Command-line interface for StellarBooks.

Run `stellarbooks demo` for a synthetic XLM payment, network fee, trial balance, replay check,
and reconciliation report. Pass `--mismatch` to compare against a closing balance one stroop
lower. A matching result exits with status 0, a mismatch with status 1, and invalid arguments
with status 2.

From the source tree, build the workspace and run `node packages/cli/dist/bin.js demo`.
See [the roadmap](../../docs/ROADMAP.md) for the remaining CLI workflows.

The `backfill` API takes a ledger source, a journal repository, a book and a bounded ledger range.
It resumes after the book's checkpoint and posts each ledger with its checkpoint in one operation.
If a source skips a ledger or a rule fails to map an event, the checkpoint stays at the last
ledger that committed successfully. Run the same range again to resume there.
After building the workspace, run `node examples/backfill.mjs` to post a captured ledger into
an in-memory journal and verify that running the same range again leaves its entries unchanged.

Licensed under MIT. See [LICENSE](../../LICENSE).

## Operational commands

Build with `pnpm run build` from the repository root. The examples use a public testnet wallet.

```sh
node packages/cli/dist/bin.js ingest fixtures/data/testnet-ledger.json GBDCULE53LUPK4XHUCXBI35MAZFQHENMZ3JRKAJS2PPYBV646M6XKVHG
node packages/cli/dist/bin.js snapshot GBDCULE53LUPK4XHUCXBI35MAZFQHENMZ3JRKAJS2PPYBV646M6XKVHG USDC GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
node packages/cli/dist/bin.js reconcile ledger.json GBDCULE53LUPK4XHUCXBI35MAZFQHENMZ3JRKAJS2PPYBV646M6XKVHG opening.json closing.json
node packages/cli/dist/bin.js register Example
node packages/cli/dist/bin.js report 1
```

Ingest reads one captured testnet file with `ledger.metadataXdr` and prints the wallet report without writing it. Save two snapshot outputs as UTF-8 JSON immediately before and after the captured ledger. Omit code and issuer for XLM. Reconcile checks these heights and compares decimal-string minor units. An absent trustline gives null and cannot match. Historical captures need snapshots saved at those heights.

Set `DATABASE_URL` to a PostgreSQL connection URI for the last two commands. Register applies migrations and stores the testnet freelancer chart. Repeat the same name to reuse the ID. Report reads the trial balance for the returned ID. Use the backfill API to populate a registered book.

Success exits 0. Invalid command syntax exits 2. Input, RPC and database failures, missing observations and reconciliation differences exit 1.
