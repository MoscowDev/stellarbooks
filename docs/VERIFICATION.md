# Verify StellarBooks

Run `pnpm install --frozen-lockfile` and `pnpm run build` with Node 22.13+ and pnpm 11. Commands below start at the repository root.

## Recorded ledgers

Run `node examples/evidence.mjs`. The fixture set includes the TESTUSD mint in ledger 6467177, transaction 27. The contract event and classic trustline both show 10,000,000,000 minor units for the recipient. The SDK test checks that the journal records it once. Ledger 6453293 also includes a 250 RAIL contract burn verified against its trustline debit.

A local Node 22.20.0 run took 999 ms for 12 ledgers, 285 transactions and 431 wallet intervals. The 50th percentile was 60 ms and the slowest ledger took 207 ms. The timer covers reading files, decoding and building a separate report for every tracked wallet. Repeat on the same machine to compare changes. These times exclude RPC and database access.

There were 599 entries, 73 contract transfer sides, five suspense entries and zero movement discrepancies. A transfer can appear from multiple wallet perspectives. Journal and movement comparisons use the same metadata. A balanced report can still require investigation.

## Live testnet

Run `node examples/testnet-evidence.mjs 6467193` while the provider retains the range. Omit the argument to use the latest 50 ledgers ending two before the tip. The recorded run from 6467144 through 6467193 read 1,191 transactions and 1,421 wallet intervals. It produced 1,834 entries, nine in suspense, with 284 decoded transfer events, one mint and zero mismatched asset movements. The sample overlaps the offline corpus. Do not add the totals.

Use `node tools/capture-sac.mjs 6467177` to save matching public metadata under dist while available. The second argument sets a page limit of 1 to 50. Review the hash, direction, asset issuer, account and signed trustline change before copying a fixture. No secret keys are involved.

For an independent observation select this public testnet example in the explorer while the account remains available.

- Wallet `GCPM6R2CZ7ZFAWWXRCVQ3T64TNRDNWNSE6O2665JA3BIDZI4MEOUWW4E`
- Code `TESTUSD`
- Issuer `GDPV6HSAEQXS3SVTI7H3JL37Y24R6YNBG6C2LDTRMKWOHULTG3A7WAX5`

A live check from ledger 6467397 to 6467398 returned 99,999,581,746 XLM minor units and 7,000,000,000 TESTUSD minor units at both boundaries. Both differences were zero. This was an inactive interval.

Check the closing height and exact asset in Reconciliation. An inactive account can match with no movement. The same RPC provider supplies ledger metadata and snapshots. These observations rely on that provider.

## External accounting check

In a Python virtual environment run `python -m pip install beancount==3.2.3` followed by `python examples/check_beancount.py`. Beancount parses and validates both journals and independently sums the wallet postings. The captured exchange gives -5.0000100 XLM and +3.5768014 USDC. The synthetic merchant gives +99.9999900 XLM and +75 USDC before opening balances. These are interval movements.

## Independent pilot

Ask a developer to run one public testnet example and compare the downloaded CSV with their own ledger. Record the revision, interval, asset and issuer, expected and actual movement, reproduction steps and any discrepancy. Obtain permission before attributing feedback or sharing account details. Compatibility checks do not establish third-party adoption.
