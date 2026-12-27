# Stellar Wave application draft

StellarBooks helps Stellar developers trace payments, swaps, fees and supported Soroban transfers from a transaction hash to balanced journal entries. An unexplained change goes to suspense so that a developer can inspect it before assigning business meaning. The [public explorer](https://moscowdev.github.io/stellarbooks/) and TypeScript SDK use public testnet data.

## Reviewer walkthrough

1. Follow the [quick start](../README.md#try-the-explorer). Open the exchange example and compare the two assets in the trial balance.
2. Switch to Soroban. In Events, inspect the transfer direction and source hash, then expand its journal entry. Download the wallet CSV and full JSON.
3. Open Reconciliation. Captured examples compare changes derived from the same metadata. For independent XLM observations, watch a public testnet G account through the next ledger. An inactive account can match without moving any funds.
4. Run `node examples/evidence.mjs` after building. The ten captured ledgers contain 222 transactions. Checking each wallet separately gives 348 wallet intervals, 490 entries, 51 contract transfer sides, **3 entries in suspense** and **zero movement discrepancies**. Transfer sides are wallet perspectives, not unique transfers. The measurements do not establish production usage or complete classification.

## Proposed contributor work

The goal is to reduce unexplained activity and give developers evidence when a balance differs. The following issues were open on 2026-12-25. The scopes below account for local work. Start with #6 and #8, then schedule #9.

| Task                                                                                    | Scope  | Acceptance test                                                                                     |
| --------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| [SAC mint and burn fixtures](https://github.com/MoscowDev/stellarbooks/issues/6)        | High   | Match verified events to classic changes without duplicate postings                                 |
| [Issued asset explorer integration](https://github.com/MoscowDev/stellarbooks/issues/7) | High   | Use issuedSnapshot and verifyIssued in the explorer. Show missing, zero and wrong issuer separately |
| [Exception review](https://github.com/MoscowDev/stellarbooks/issues/8)                  | Medium | Follow a suspense posting to its source and export the exception                                    |
| [Payment reference](https://github.com/MoscowDev/stellarbooks/issues/9)                 | Medium | Match a batch including an issued payment. Reject shared sources and issuer mismatches              |

## Issue review on 2026-12-25

- #1 has first and subsequent sequence mismatch coverage in `rpc-source.test.ts`. Recommend closing after maintainer review.
- #2 has separate wallet checks in `ingest.test.ts`. Keep the whole-ledger test with both wallets tracked. Assert one fee, two stable payment keys and zero net internal clearing for transaction 6.
- #3 and #4 have runnable examples in `examples/account-statement.mjs` and `examples/report-json.mjs`. Check the remaining package test and README requirements before closing.
- #6 still needs independently captured mint and burn metadata. Synthetic netting tests do not establish that evidence.
- #7 has SDK and recorded RPC coverage in this change. Retitle only after merge. Keep provider errors distinct from missing trustlines in the UI.
- #8 should reproduce the unresolved claim in ledger 5919620, transaction 7. Export signed units, asset, reason and hash and verify the journal stays unchanged.
- #9 should extend the existing XLM example with two invoices that compete for one transaction and reject both.

## Before submission

- Check the rejection feedback and [Drips maintainer guide](https://docs.drips.network/wave/maintainers/participating-in-a-wave/) for program and ownership requirements.
- Apply the issue updates above after merge. Select tasks according to reviewer availability.
- Link the tested revision, [CI run](https://github.com/MoscowDev/stellarbooks/actions), public demo and installable release once available. Document any independent pilot with permission. This draft makes no adoption claim.
- State who will review ingestion and SDK changes and when they can respond. Keep the first review batch small enough for the team to reproduce every result.
