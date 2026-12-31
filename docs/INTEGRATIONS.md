# Integration checks

These examples verify compatibility with external software. Neither implies a partnership or production usage. Run `pnpm install --frozen-lockfile` and `pnpm run build` first.

## Beancount

The [exporter](../examples/beancount.mjs) reads a captured testnet exchange and its network fee. It maps the exact issued asset and XLM to distinct currencies, preserves seven decimal places and uses source keys for transaction narratives. Unknown assets fail closed.

```sh
node examples/beancount.mjs > exchange.bean
bean-check exchange.bean
```

Use UTF-8 or ASCII output. On Windows PowerShell use `node examples/beancount.mjs | Set-Content -Encoding ascii exchange.bean`. Verified with Beancount 3.2.3. Run `node examples/beancount.mjs --merchant` for the synthetic invoice example. The [verification guide](VERIFICATION.md) checks both sets of wallet movements with Beancount.

## LiquiVault

### AI-assisted interoperability review

The [factoring transaction](https://stellar.expert/explorer/testnet/tx/ff33b5cbc28ef071af6413487ce9e52ec95f96bc1817d212ad6122ea02ee1b4f) at Testnet ledger 6434502 exposed a documentation error in StellarBooks. The previous synthetic example used one contract for both roles. Following that example on this transaction returns null even though the journal contains the payment.

The [escrow](https://github.com/MoscowDev/LiquiVault/blob/6881f639a266cdd0a10c5a6c3b8f06db54823e00/liquivault-contracts/contracts/factoring_escrow/src/lib.rs#L200) requests the advance. The [pool](https://github.com/MoscowDev/LiquiVault/blob/6881f639a266cdd0a10c5a6c3b8f06db54823e00/liquivault-contracts/contracts/liquidity_pool/src/lib.rs#L282) transfers the tokens. Decode the factored event using the configured escrow. Confirm the same successful transaction contains the pool allocation for that escrow, merchant and principal. Pass the configured liquidity pool as argument four of matchFactoringPayout. Its positional API and matching logic are unchanged.

| Observed for invoice 1   |                Amount |
| ------------------------ | --------------------: |
| Face value               | 10,000.0000000 LVTEST |
| Discount                 |    214.3799784 LVTEST |
| Merchant payout          |  9,785.6200216 LVTEST |
| Merchant transaction fee |         0.0070539 XLM |

StellarBooks reconciled two merchant entries with zero suspense. The adapter linked one existing transfer. Store its posting key atomically with the invoice update to prevent reuse. The matcher alone cannot authenticate a decoded object or establish that the supplied transaction hash belongs to it.

### Reproduce and review

Run from StellarBooks with workspace dependencies installed. The example builds the pinned LiquiVault decoder against the Stellar SDK used by StellarBooks. No wallet or database is needed.

```sh
pnpm run build
git clone https://github.com/MoscowDev/LiquiVault.git dist/LiquiVault
git -C dist/LiquiVault checkout 6881f639a266cdd0a10c5a6c3b8f06db54823e00
node examples/liquivault.mjs
pnpm run test packages/sdk/test/liquivault.test.ts
```

The [replay](../examples/liquivault.mjs) reads gzip-compressed LedgerCloseMeta from the Testnet getLedgers response. The fixture stores the decoded metadataXdr bytes. The script checks their SHA-256 and the transaction hash against the deployment record. It rejects the wrong sender, discount, transaction, asset and duplicate transfer.

**Independent reviewer prompt**

Compare the pool and escrow IDs in the [deployment record](https://github.com/MoscowDev/LiquiVault/blob/6881f639a266cdd0a10c5a6c3b8f06db54823e00/liquivault-contracts/deployments/testnet.json) with the transaction events. Can you reproduce the unique posting? Report both commit IDs, the command you ran, the expected and observed results, and any discrepancy. Omit credentials.

This covers one Testnet factoring payment. Settlement, defaults, multi-invoice batches and live production usage remain untested here. Both projects share a maintainer. This replay provides technical evidence only and carries no independent human endorsement.
