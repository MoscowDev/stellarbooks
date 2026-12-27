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

The [adapter example](../examples/liquivault.mjs) runs the [LiquiVault event decoder](https://github.com/MoscowDev/liquivault-sdk/blob/6815196d057bc71940a2ecdb211c8cb728cea9ad/src/events.ts) against synthetic factoring data. It matches invoice 42 to a single merchant payment and checks the discount, transaction identity and ambiguous payment rejection. No funds move.

```sh
git clone https://github.com/MoscowDev/liquivault-sdk.git dist/liquivault-sdk
git -C dist/liquivault-sdk checkout 6815196d057bc71940a2ecdb211c8cb728cea9ad
node examples/liquivault.mjs
```

For a real integration, pass an event from the application's configured escrow, the same RPC transaction hash and the exact payout asset. Use the returned source key to record the match atomically with your invoice update. The adapter adds no revenue or settlement posting.
