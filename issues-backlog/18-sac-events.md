# Verify SAC mint and burn with captured testnet ledgers

**Status** Mint coverage is in packages/sdk/test/inspect.test.ts. Remaining work is a verified burn from a successful host function invocation. Classic payments to issuers do not exercise this path.

**Complexity** High

The opt-in decoder in `packages/stellar-ingest/src/deltas/sac.ts` has synthetic event coverage. Add independently captured testnet evidence for mint and burn. Use public ledger metadata only. Include the ledger sequence, transaction hash, emitting contract and a short derivation of the expected amount for each case. Exclude custom tokens and clawbacks.

## Acceptance tests

- Verify the network-derived SAC address. Include negative controls for spoofed asset labels, failed invocations and diagnostic events.
- Add independently inspected mint and burn fixtures with the affected G account and exact expected minor units. Classify the economic movement once. A different trustline change must remain in suspense.
- Demonstrate stable replay and unchanged source keys for existing transfer fixtures. Document capture provenance in `fixtures/README.md`. Run `pnpm run check` and update the evidence totals if the corpus changes.
