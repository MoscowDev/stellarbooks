# Extend invoice matching to issued assets and batches

**Complexity** Medium

Extend the single XLM receipt in `examples/payment-reference.mjs` with a batch of synthetic invoices and a captured issued-asset payment. A wallet receipt alone does not establish revenue.

## Acceptance tests

- Require the expected payer, recipient, asset including issuer, exact bigint amount and transaction reference. Return the matching source key per invoice. Reject multiple invoices competing for the same source regardless of input order.
- Demonstrate missing, wrong issuer, partial and ambiguous payments. Each stays unresolved. Replaying one source key cannot settle twice.
- Add tests and a README command with expected output. Mark invoice data as synthetic and leave the default chart unchanged.

This task excludes tax logic, live payment submission and database migrations.
