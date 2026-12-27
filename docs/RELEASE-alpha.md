# Draft release notes for StellarBooks v0.1.0-alpha.1

[Open the public testnet explorer](https://moscowdev.github.io/stellarbooks/) or inspect the [SDK examples](../packages/sdk/README.md).

This prerelease includes testnet wallet reports, XLM snapshot checks, opt-in SAC and custom SEP-41 token events, a LiquiVault payout matcher and a Beancount export example. The SDK reads public G accounts. Custom token amounts use trusted events and have no independent storage check.

## Install from GitHub

Until release assets are published, use the workspace build in the SDK guide. The following command assumes all four tarballs are available locally. Use Node 22.13+ and an ESM project.

```sh
npm install ./stellarbooks-core-0.1.0-alpha.1.tgz ./stellarbooks-reports-0.1.0-alpha.1.tgz ./stellarbooks-stellar-ingest-0.1.0-alpha.1.tgz ./stellarbooks-sdk-0.1.0-alpha.1.tgz
```

Use a fresh book when enabling additional event types. The decoder can produce different posting keys. This is unaudited alpha software. Review unclassified activity and business rules before relying on reports.
