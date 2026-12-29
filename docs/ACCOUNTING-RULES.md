# Accounting Rules

How each Stellar operation and event becomes journal entries. This document is normative: the
mapping code and its fixtures must match it, and a change to either must update this file.

`decodeLedger` decodes every transaction in a ledger, and `classifyTransaction` turns tracked
wallets' activity into events. **Captured** means assertions against committed testnet data in the [ingest tests](../packages/stellar-ingest/test/) or [SDK tests](../packages/sdk/test/inspect.test.ts). **Live check** means the operation
appeared in the opt-in testnet run, which requires zero mapping failures and an exact match between
journal wallet totals and changes decoded from the same metadata, but makes no per-operation assertions. Unexplained XLM and trustline changes go to suspense.
Issue numbers in this document refer to [local roadmap tasks](../issues-backlog/).
The balance-effect column summarises [Stellar operations research](research/stellar-operations.md).

## Conventions

- **Signed amounts:** debits are positive and credits are negative. Each entry sums to zero **per
  asset** (ADR-0005).
- **Exchanges** go through the `Conversion` account.
- **Fees** are charged to the fee-paying account (the outer account for fee-bump transactions), and
  are booked as network fees expense, which is the default policy (Q-015).
- **Unexplained balance changes** on a tracked account go to `Suspense` (Q-016, ADR-0008).
- **Reserves and sponsorship** move no value. The journal excludes reserve requirements. It does not report available spending balances.

## Transaction-level

| Source                                | Balance effect (research)                                  | Journal entries                                                                                                       | Fixture                                                                                        |
| ------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Fee charged (successful or failed tx) | Fee-paying account loses `feeCharged`                      | Debit network fees, credit fee payer wallet, for `feeCharged`                                                         | Captured (25 transactions); live check                                                         |
| Soroban fee refund                    | Refundable part returned (P23+: post-apply fee processing) | Netted into the single fee entry (`feeCharged` is already net). ADR-0008 asks for a separate refund event (issue 05). | Decoder fee check on all 18 Soroban transactions of 5796891; exact values for tx 9; live check |
| Fee-bump transaction                  | Outer fee source pays; inner source runs the operations    | Fee entry on the outer fee source                                                                                     | Captured (tx 9); live check                                                                    |
| Failed transaction                    | Fee only; operations have no effect                        | Fee entry only                                                                                                        | Captured (txs 1 and 3); live check                                                             |

The decoder checks every transaction: the fee payer's XLM changes in fee processing,
`postTxApplyFeeProcessing` and transaction-level changes must net to exactly `-feeCharged`.

## Operations

| #   | Operation                          | Balance effect (research)                                   | Journal entries                                                                                         | Fixture                                                    |
| --- | ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 0   | `create_account`                   | XLM from source to new account                              | `transfer` (`create_account`) on each tracked side; none when the starting balance is 0 (sponsored)     | Captured (tx 4); live check                                |
| 1   | `payment`                          | Asset from source to destination                            | `transfer` (`payment`) on each tracked side                                                             | Captured (tx 6); live check                                |
| 2   | `path_payment_strict_receive`      | Multi-asset; received = `last.amount`, sent derived (Q-021) | Payment to self: `exchange`. Other accounts: verified endpoint transfers                                | Captured, to self (5919962)                                |
| 3   | `manage_sell_offer`                | Moves only if it crosses                                    | Crossing amounts to suspense (issue 15)                                                                 | Captured, no cross (tx 0); live check                      |
| 4   | `create_passive_sell_offer`        | Moves only if it crosses                                    | Crossing amounts to suspense (issue 15)                                                                 | Not observed                                               |
| 5   | `set_options`                      | None (reserve only)                                         | none (metadata)                                                                                         | Live check                                                 |
| 6   | `change_trust`                     | None (reserve only)                                         | none (metadata)                                                                                         | Captured removal (5919140); live check                     |
| 7   | `allow_trust` (deprecated)         | Indirect (offer removal, LP redemption)                     | Any balance change to suspense                                                                          | Not observed                                               |
| 8   | `account_merge`                    | All XLM from source to destination                          | `transfer` (`account_merge`) for the amount the destination received; none when it is 0                 | Captured (tx 5); live check                                |
| 9   | `inflation` (retired)              | None (`opNOT_SUPPORTED`)                                    | none                                                                                                    | n/a                                                        |
| 10  | `manage_data`                      | None (reserve only)                                         | none (metadata)                                                                                         | Captured (failed tx 3); live check                         |
| 11  | `bump_sequence`                    | None                                                        | none                                                                                                    | Live check                                                 |
| 12  | `manage_buy_offer`                 | Moves only if it crosses                                    | Crossing amounts to suspense (issue 15)                                                                 | Live check                                                 |
| 13  | `path_payment_strict_send`         | Multi-asset                                                 | Payment to self: `exchange`. Other accounts: verified endpoint transfers                                | Captured, to self (tx 2) and to another account (5919253)  |
| 14  | `create_claimable_balance`         | Asset from source to escrow                                 | `escrow` `lock` for the creator; balance ID from the created entry                                      | Captured (5919620 tx 1)                                    |
| 15  | `claim_claimable_balance`          | Escrow to claimant (amount from meta)                       | Claimant's change to suspense; the creator side needs a balance-ID lookup (Q-042, issue 12)             | Captured (5919620 tx 7)                                    |
| 16  | `begin_sponsoring_future_reserves` | None                                                        | none (metadata)                                                                                         | Live check                                                 |
| 17  | `end_sponsoring_future_reserves`   | None                                                        | none (metadata)                                                                                         | Live check                                                 |
| 18  | `revoke_sponsorship`               | None (reserve shifts)                                       | none (metadata)                                                                                         | Not observed                                               |
| 19  | `clawback`                         | Holder's asset destroyed                                    | `transfer` (`clawback`) out of the holder, booked as a write-off                                        | Captured (5918543)                                         |
| 20  | `clawback_claimable_balance`       | Escrowed asset destroyed                                    | Not classified; no wallet balance changes                                                               | Captured (5918066)                                         |
| 21  | `set_trust_line_flags`             | Indirect (offer removal, LP redemption)                     | Any balance change to suspense                                                                          | Live check                                                 |
| 22  | `liquidity_pool_deposit`           | Two assets to pool, shares minted (meta only)               | `exchange` from the source's own deltas                                                                 | Captured (5918402)                                         |
| 23  | `liquidity_pool_withdraw`          | Shares burned, two assets returned (meta only)              | `exchange` from the source's own deltas                                                                 | Not observed                                               |
| 24  | `invoke_host_function`             | Contract-dependent (meta plus SAC/SEP-41 events)            | See [token events](#soroban-token-events-m4). Unexplained account and trustline changes go to suspense. | Captured (18 txs, exact values for one wallet); live check |
| 25  | `extend_footprint_ttl`             | Fee only                                                    | none                                                                                                    | Live check                                                 |
| 26  | `restore_footprint`                | Fee only                                                    | none                                                                                                    | Live check                                                 |

## Soroban token events (M4)

The SDK enables Stellar Asset Contract (SAC) events in `capture` and `recent`. With the lower-level
[decoder](../packages/stellar-ingest/README.md#opt-in-soroban-token-events), set `sacTransfers: true`.
Both interfaces require an explicit list of trusted contract IDs for custom SEP-41 tokens.

For successful single host invocations with v3 or v4 metadata, the classifier records the
following movements for tracked G accounts. It skips token self-transfers and excludes the classic asset issuer from holder accounting. The entries use the template rules below.

| Event      | Treatment                                                                                | Evidence                                                                        |
| ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `transfer` | Outgoing for the sender, incoming for the recipient. Use clearing when both are tracked. | Captured SAC transfers in the [SDK tests](../packages/sdk/test/inspect.test.ts) |
| `mint`     | Debit the recipient wallet and credit the template inflow account.                       | [TESTUSD](../fixtures/data/sac-6467177.json), ledger 6467177, transaction 27    |
| `burn`     | Debit write-off and credit the holder wallet.                                            | [RAIL](../fixtures/data/sac-6453293.json), ledger 6453293, transaction 19       |
| `clawback` | Debit write-off and credit the holder wallet.                                            | [Synthetic decoder tests](../packages/stellar-ingest/test/token-events.test.ts) |

SAC events explain XLM or trustline movements. Only the unexplained difference goes to suspense.
The SDK reports custom tokens in `eventOnly` and excludes them from `matched`. It does not verify
contract storage or read balances held by C addresses. See the [verification guide](VERIFICATION.md).

## Template mapping (M1)

How the built-in templates (`standardRules`) turn each economic event into lines. Signs: `+` is a
debit and `−` is a credit. **W** is the wallets account (1100) with the wallet sub-ledger. The first
matching rule wins, in the order listed. Templates differ only in the policy accounts:

| Template   | Inflow (`transfer-in`)         | Outflow (`transfer-out`, escrow `release`) | Write-off |
| ---------- | ------------------------------ | ------------------------------------------ | --------- |
| freelancer | 4100 Client income             | 6100 Business expenses                     | 6950      |
| merchant   | 4100 Sales                     | 6100 Supplier payments and refunds         | 6950      |
| payroll    | 3100 Employer funding (equity) | 6100 Salaries and wages                    | 6950      |

| Rule id              | Event                                                                               | Lines                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `fee`                | `fee`                                                                               | + 6900 Network fees, − W                                                                              |
| `fee-refund`         | `fee_refund`                                                                        | + W, − 6900                                                                                           |
| `transfer-write-off` | `transfer` out via `clawback`, `contract_clawback` or `contract_burn`               | + write-off, − W                                                                                      |
| `transfer-internal`  | `transfer` whose counterparty is a tracked wallet (including itself: self-payments) | in: + W, − 1190; out: + 1190, − W                                                                     |
| `transfer-in`        | other incoming `transfer`                                                           | + W, − inflow                                                                                         |
| `transfer-out`       | other outgoing `transfer`                                                           | + outflow, − W                                                                                        |
| `exchange`           | `exchange`                                                                          | per given asset: − W, + 3900 Conversion; per received asset: + W, − 3900                              |
| `escrow`             | `escrow` lock / reclaim / release / clawed_back                                     | lock: + 1150, − W; reclaim: + W, − 1150; release: + outflow, − 1150; clawed_back: + write-off, − 1150 |
| `unclassified`       | `unclassified_change`                                                               | + W by the signed delta, − 2990 Suspense                                                              |

These are **defaults, not advice**. For example, a payroll wallet receiving money from an employer's
treasury is booked as equity funding. If your treasury is a tracked wallet, the transfer is internal
instead. Override with `extendRuleSet`.

Operations marked "suspense" above still reach the journal exactly. They need review, or a
dedicated classifier, before they land in the right account.

## Captured XLM example

The default freelancer rules debit expenses (6100) and credit the sender wallet (1100)
by 10,000,000 stroops. The fee rule debits network fees (6900) and credits the sender wallet
(1100) by 100 stroops. See [the runnable example](../examples/raw-payment.mjs).
