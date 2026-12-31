# StellarBooks appeal evidence · 31 December 2026

## Submission draft

Please reconsider StellarBooks based on a working Soroban accounting workflow. The original review highlighted the absence of a native contract. A publisher can now commit a trial balance generated from real Stellar ledger metadata, and an independent reviewer can detect a one-unit change without transmitting the statement.

The [Testnet checkpoint](https://stellar.expert/explorer/testnet/tx/14ab10e0055dd98c3a74038b95f61342028858114d046ad4fcebb910f34aed63) records the digest for an exchange with two journal entries. The contract checks publisher authorization and prevents replacement of a recorded period. The SDK and a local production build of the explorer both accepted the original statement and rejected the edited copy. The contract establishes who published the commitment and whether the statement matches. Financial accuracy still requires review.

## LiquiVault interoperability

We replayed [LiquiVault invoice 1](https://stellar.expert/explorer/testnet/tx/ff33b5cbc28ef071af6413487ce9e52ec95f96bc1817d212ad6122ea02ee1b4f) from Testnet ledger 6434502. The escrow emitted the invoice event, while the liquidity pool sent the funds. Using the escrow as the payment sender missed the transfer. The [corrected example and regression test](https://github.com/MoscowDev/stellarbooks/pull/21) match the 9,785.6200216 LVTEST advance to one existing posting. The merchant report contains two entries including the XLM fee and zero suspense entries.

[Replay instructions](INTEGRATIONS.md#liquivault) and the [passing integration CI run](https://github.com/MoscowDev/stellarbooks/actions/runs/52990241067) document the checks. The integration PR passed 238 tests with two opt-in skips. The merged main CI run passed the contract, typecheck, lint, test, audit, PostgreSQL 15 and PostgreSQL 18 jobs, and deployed Pages successfully. The full decoder replay uses a separate pinned LiquiVault checkout. Both projects share a maintainer. This demonstrates interoperability on one Testnet transaction. It does not establish independent adoption or review.

We requested [independent reproduction](https://github.com/MoscowDev/stellarbooks/issues/22), [contract review](https://github.com/MoscowDev/stellarbooks/issues/23), [npm installation feedback](https://github.com/MoscowDev/stellarbooks/issues/24), [additional reconciliation cases](https://github.com/MoscowDev/stellarbooks/issues/25) and [accessibility testing](https://github.com/MoscowDev/stellarbooks/issues/26). These are invitations. No external review is claimed.

## Receipts and reproducibility

- Contract `CA3YZOLBZGKP7YDDA2YYRSJ6VYPLEVUAJLLFBJUVPAQF3QKTV3A7WY3A`
- Deployment [34775140af25e6021b2d190dc58724d6a7727726ed3335e686fde35f5b1a94a5](https://stellar.expert/explorer/testnet/tx/34775140af25e6021b2d190dc58724d6a7727726ed3335e686fde35f5b1a94a5) at 6539939
- Publication [14ab10e0055dd98c3a74038b95f61342028858114d046ad4fcebb910f34aed63](https://stellar.expert/explorer/testnet/tx/14ab10e0055dd98c3a74038b95f61342028858114d046ad4fcebb910f34aed63) at 6539975
- [Publisher, registration, digest, events and replay commands](ATTESTATION.md)
- [Public explorer](https://moscowdev.github.io/stellarbooks/), [published SDK 0.1.0-alpha.2](https://www.npmjs.com/package/@stellarbooks-dev/sdk/v/0.1.0-alpha.2) and [GitHub prerelease](https://github.com/MoscowDev/stellarbooks/releases/tag/v0.1.0-alpha.2).
- A clean installation of `@stellarbooks-dev/sdk@alpha` resolved to 0.1.0-alpha.2. Five exported functions loaded and the downloaded tarball matched the GitHub release SHA-256. The LiquiVault example correction is in the repository after this release.
- Five Rust unit tests passed. The contract-only target passed `cargo test --locked` on Windows. The patched dependency audit returned no known vulnerabilities. Stellar CLI produced a 3,467-byte WASM. The alpha.2 default suite passed 237 tests with two opt-in cases skipped. The live RPC case passed separately and the PostgreSQL case passed on both 15 and 18. No failed cases remained.
- Beancount 3.2.3 independently parsed both exports. The captured exchange changed the wallet by -5.0000100 XLM and +3.5768014 USDC. The separate synthetic merchant case ended at 99.9999900 XLM and 75 USDC.
- Offline corpus of 12 ledgers, 285 transactions, 599 entries, five suspense entries and zero reconciliation mismatches. Lossless gzip reduced ledger files from 4,015,370 to 2,282,374 bytes (43.2%). The original review estimated 3.92 MB.
- Original review reported 52 commits, seven active days, a single contributor and zero merged PRs. Six substantive PRs have merged: [contract](https://github.com/MoscowDev/stellarbooks/pull/16), [SDK](https://github.com/MoscowDev/stellarbooks/pull/17), [fixtures](https://github.com/MoscowDev/stellarbooks/pull/18), [explorer](https://github.com/MoscowDev/stellarbooks/pull/19), [release](https://github.com/MoscowDev/stellarbooks/pull/20) and [LiquiVault integration](https://github.com/MoscowDev/stellarbooks/pull/21). The final main CI run passed and deployed Pages. These are maintainer changes. No independent review is claimed.

## Ninety-second recording

1. Open the local explorer. Select Exchange and show the fee, XLM and USDC entries, then Trial balance.
2. Run `node examples/attest.mjs`. Show two entries and the digest beginning 52bfd2e5.
3. Open the publication receipt above and show Published at 6539975. Explain that this is the recorded publication. For a live signing take, use the fresh deployment instructions in [the demo](ATTESTATION.md) and enter that contract and publisher instead.
4. In Accounting attestations, look up ledger 5796891. Compare the returned digest, choose statement.json and verify. Choose modified.json and verify again. Show the changed debit and the invalid result.
5. Close by explaining the limits of publisher identity, Testnet resets and statement scope.
