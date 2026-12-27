# Trace suspense entries in the explorer

**Status** Implemented in the Review example. Verify with node explorer/smoke.mjs and the [browser check](../tools/browser-check.mjs).

**Complexity** Medium

A balanced report can still contain a movement that needs classification. Add an exceptions view in `explorer/app.mjs` using the suspense account from the SDK chart. Include source hash, asset, signed minor units and the event reason. Preserve the full journal and use text nodes for untrusted content.

## Acceptance tests

- Add a captured example with suspense from the evidence corpus. The exception count agrees with the summary. Following the hash opens the corresponding entry even when a transaction has multiple postings.
- Export only exceptions as CSV using the reports serializer. Round-trip an amount above the safe JS integer limit.
- Verify the no-exceptions state and keyboard navigation. Extend `explorer/smoke.mjs` and document the example.

No changes to accounting rules, storage or posting keys.
