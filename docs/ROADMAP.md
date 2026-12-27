# StellarBooks roadmap

The [approved plan](../PLAN.md) defines the target library and its milestones. This page tracks
where each milestone stands. [Open questions](OPEN-QUESTIONS.md) record decisions and verification
gaps, and the [issue drafts](../issues-backlog/) break the remaining work into contributor-sized
pieces.

## Milestone status

| Milestone (PLAN.md)         | Status      | Evidence and what remains                                                                                                                                                                                                                       |
| --------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 Scaffolding              | Done        | Workspace, CI (typecheck, lint, format, tests, API docs, audit), project documents and templates.                                                                                                                                               |
| M1 Core domain              | Done        | Amounts, chart templates, rules, validation, keys and reversals, with property-based tests.                                                                                                                                                     |
| M2 Fixtures                 | Mostly done | Ten real testnet ledgers with exact assertions, and a capture tool. Remaining: operations rare on testnet, such as pool withdrawals (issue 34).                                                                                                 |
| M3 Stellar ingest (classic) | Mostly done | Whole-ledger decoding with fee checks and a scheduled live test. Remaining: offer fills (15), claims (12, Q-042), and refund events (05).                                                                                                       |
| M4 Soroban                  | Partly done | Opt-in SAC and trusted SEP-41 transfer, mint, burn and clawback events. Remaining work includes captured mint and burn evidence and storage checks.                                                                                             |
| M5 Storage                  | Mostly done | Migrations, database-enforced integrity and atomic checkpoints, per-book posting keys, replay content checks, and parity for journal filters. Atomic book and chart registration with replay checks. Legacy books retain their original charts. |
| M6 Reports and period close | Mostly done | Ledger, trial balance, statements, snapshots, CSV/JSON and period cutoffs. Remaining: closing entries (37).                                                                                                                                     |
| M7 Reconciliation           | Partly done | Exact comparison against a supplied snapshot. Remaining: historical snapshots beyond live XLM and classic trustline checks and persisted runs (38).                                                                                             |
| M8 Valuation                | Partly done | Exact valuation with recorded provenance and a manual price source. Remaining: CSV price source and persisted quotes (39).                                                                                                                      |
| M9 CLI and examples         | Partly done | Offline demo, report examples and a bounded backfill API with gap detection and checkpoint resume. CLI supports fixture inspection, registration, reports and snapshot reconciliation.                                                          |

## Next priorities

1. **Stellar Wave:** apply the reviewed issue scopes after merge. See the [submission notes](WAVE-SUBMISSION.md) for proposed work.
2. **Fewer suspense entries:** Soroban token events (18, 19), offer fills (15) and claimable-balance claims (12).
3. **Operations:** persist reconciliation runs and add historical observations.
4. **Proof:** capture SAC mint and burn metadata for independent review.
