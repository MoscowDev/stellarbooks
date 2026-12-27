# Stellar Wave application draft

StellarBooks helps Stellar developers trace payments, swaps, fees and supported Soroban transfers from a transaction hash to balanced journal entries. An unexplained change goes to suspense so that a developer can inspect it before assigning business meaning. The [public explorer](https://moscowdev.github.io/stellarbooks/) and TypeScript SDK use public testnet data.

## Reviewer walkthrough

1. Follow the [quick start](../README.md#try-the-explorer). Open the exchange example and compare the two assets in the trial balance.
2. Switch to Soroban. In Events, inspect the transfer direction and source hash, then expand its journal entry. Download the wallet CSV and full JSON.
3. Select **Review**. Inspect the signed suspense movement for transaction 7 in ledger 5919620. Follow its hash to the original entry and export the exceptions CSV.
4. Select **Merchant** for a simulated invoice, exchange and network fee. Compare the closing balances and export the journal. Beancount independently checks both the captured exchange and the synthetic merchant export.
5. Run the [verification steps](VERIFICATION.md) to reproduce the offline corpus, read a 50-ledger testnet interval or watch XLM and a selected trustline together.

## Contributor work

Start with the captured burn case in #6 and competing invoices in #9. The [contributor guide](../CONTRIBUTING.md) describes setup, acceptance tests and review. Confirm reviewer availability before assigning parallel work.

## Issue audit

- #1 has first-page sequence mismatch tests and package documentation. #7 has SDK tests and a live explorer workflow. #8 has the Review example, signed export, keyboard navigation and browser checks. Close these once verified on the default branch.
- Keep #6 open for independently captured burn metadata. The mint fixture alone covers only one direction.
- Check #2, #3 and #4 against the package-level acceptance tests before assigning. The existing examples cover part of that work.
- Keep #9 open. The merchant demo matches one invoice. Batch conflicts and competing invoices need separate coverage.

## Appeal checklist

- Address each concern in the rejection notice and check the [maintainer guide](https://docs.drips.network/wave/maintainers/participating-in-a-wave/).
- Link the reviewed commit, successful CI run and deployed explorer after checking the new examples on the public site.
- Distinguish public testnet evidence from simulated invoices. Include independent feedback only with permission. This draft makes no adoption claim.
