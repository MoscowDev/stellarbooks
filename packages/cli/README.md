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
