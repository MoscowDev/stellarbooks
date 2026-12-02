# ADR-0012: Fee-bump transaction identity

- Status: Proposed (matches the decoder's existing behavior)
- Refines: ADR-0010 and ADR-0011

The ledger decoder joins signed envelopes to results by transaction hash. A fee-bump envelope has
an outer hash and contains a signed inner transaction with its own hash. The outer fee source
pays the fee and the inner operation sources retain their accounting attribution.

Use the outer result hash in every source key for a fee-bump transaction. One identifier ties
all journal entries back to the applied result, and replaying the same ledger yields the same
keys. The captured fee bump at apply index 9 in testnet ledger 5796891 verifies that the hashes
differ, the outer fee source pays, and the resulting journal keys use the outer hash.
