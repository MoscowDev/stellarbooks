# Classify SAC mint and burn events

**Complexity** High

Extend the opt-in transfer decoder in `packages/stellar-ingest/src/deltas/sac.ts`. Preserve default decoding and current transfer source positions. Handle successful host invocations only. Exclude custom tokens and clawbacks.

## Acceptance tests

- Verify the network-derived SAC address. Reject a spoofed asset label, failed invocation, diagnostic event and nonpositive amount.
- Add independently inspected mint and burn fixtures with the affected G account and exact expected minor units. Classify the economic movement once. A different trustline change must remain in suspense.
- Demonstrate stable replay and unchanged source keys for existing transfer fixtures. Document supported event shapes and migration implications.
