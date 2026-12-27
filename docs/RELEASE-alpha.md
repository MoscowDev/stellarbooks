# StellarBooks v0.1.0-alpha.1

[Open the public testnet explorer](https://moscowdev.github.io/stellarbooks/) or inspect the [SDK examples](https://github.com/MoscowDev/stellarbooks/blob/v0.1.0-alpha.1/packages/sdk/README.md).

This prerelease includes testnet wallet reports, XLM and issued-asset snapshot checks, exception exports, opt-in SAC and custom SEP-41 token events, a LiquiVault payout matcher and a Beancount export example. The SDK reads public G accounts. Custom token amounts use trusted events and have no independent storage check.

[Search the API reference](https://moscowdev.github.io/stellarbooks/api/) or download the captioned two-minute MP4 below. Merchant is simulated. Review uses a captured testnet ledger.

The repository also includes a [read-only mainnet example](https://github.com/MoscowDev/stellarbooks/blob/v0.1.0-alpha.1/examples/mainnet.mjs). Run it from a built checkout.

## Install from GitHub

Download all four .tgz assets from this release into one directory. Check SHA256SUMS before installing. Use Node 22.13+ and an ESM project.

```sh
npm install ./stellarbooks-core-0.1.0-alpha.1.tgz ./stellarbooks-reports-0.1.0-alpha.1.tgz ./stellarbooks-stellar-ingest-0.1.0-alpha.1.tgz ./stellarbooks-sdk-0.1.0-alpha.1.tgz
```

Use a fresh book when enabling additional event types. The decoder can produce different posting keys. This is unaudited alpha software. Review unclassified activity and business rules before relying on reports.
