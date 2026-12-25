# Compare issued asset movements with RPC trustline snapshots

**Complexity** High

Extend the live XLM check in `packages/sdk/src/index.ts` for a caller-selected classic asset. Read the account and trustline at one RPC height per snapshot. Preserve the existing native API. Exclude persistence and arbitrary historical lookup.

## Acceptance tests

- Validate network, account, code, issuer and both ledger boundaries. Reject two assets sharing a code but differing in issuer.
- Distinguish an absent trustline from a zero balance. Never claim a match for a missing observation.
- Add recorded RPC responses, an exact match and a one-unit mismatch with signed difference. Keep routine tests offline. Document provider trust and reproducible live verification.
