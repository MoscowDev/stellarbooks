# Stellar Wave application draft

StellarBooks helps Stellar developers trace payments, swaps, fees and supported Soroban transfers from a transaction hash to balanced journal entries. An unexplained change goes to suspense so that a developer can inspect it before assigning business meaning. The [public explorer](https://moscowdev.github.io/stellarbooks/) and TypeScript SDK use public testnet data.

## Reviewer walkthrough

1. Follow the [quick start](../README.md#try-the-explorer). Open the exchange example and compare the two assets in the trial balance.
2. Switch to Soroban. In Events, inspect the transfer direction and source hash, then expand its journal entry. Download the wallet CSV and full JSON.
3. Open Reconciliation. Captured examples compare changes derived from the same metadata. For independent XLM observations, watch a public testnet G account through the next ledger. An inactive account can match without moving any funds.
4. Run `node examples/evidence.mjs` after building. The ten captured ledgers contain 222 transactions. Checking each wallet separately gives 348 wallet intervals, 494 entries, 51 contract transfer sides, **11 entries in suspense** and **zero movement discrepancies**. Transfer sides are wallet perspectives, not unique transfers. The measurements do not establish production usage or complete classification.

## Proposed contributor work

The goal is to reduce unexplained activity and give developers evidence when a balance differs. These tasks are open on GitHub. Each can start from the current SDK independently.

| Task                                                                             | Scope  | Acceptance test                                                              |
| -------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------- |
| [SAC mint and burn fixtures](https://github.com/MoscowDev/stellarbooks/issues/6) | High   | Match verified events to classic changes without duplicate postings          |
| [Issued asset checks](https://github.com/MoscowDev/stellarbooks/issues/7)        | High   | Distinguish missing trustlines, zero balances and wrong issuers              |
| [Exception review](https://github.com/MoscowDev/stellarbooks/issues/8)           | Medium | Follow a suspense posting to its source and export the exception             |
| [Payment reference](https://github.com/MoscowDev/stellarbooks/issues/9)          | Medium | Match a captured payment to an explicit invoice and reject ambiguous matches |

## Before submission

- Check the rejection feedback and [Drips maintainer guide](https://docs.drips.network/wave/maintainers/participating-in-a-wave/) for program and ownership requirements.
- Review GitHub issues #1 through #4 against work already merged. Close or narrow completed scopes before proposing new ones. Select tasks according to reviewer availability.
- Link the tested revision, [CI run](https://github.com/MoscowDev/stellarbooks/actions), public demo and installable release once available. Document any independent pilot with permission. This draft makes no adoption claim.
- State who will review ingestion and SDK changes and when they can respond. Keep the first review batch small enough for the team to reproduce every result.
