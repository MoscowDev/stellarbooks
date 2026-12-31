# StellarBooks 0.1.0-alpha.2

## Release notes

Verify Testnet trial balances with the [Soroban attestation contract](ATTESTATION.md). The SDK adds versioned SHA-256 commitments, read-only retrieval, transaction preparation and explicit external signing. The explorer compares statements locally. Existing accounting APIs remain available. Only the SDK package changes version.

## Pull request drafts

Open these branches in order against the previous branch, starting from main. Retarget each dependent PR to main after its parent merges with commit ancestry preserved.

| Branch                                 | Title and scope                                                                                  | Validation                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| feat/soroban-attestation-contract      | Require publisher authorization and preserve immutable accounting checkpoints                    | Five Rust tests, deployed WASM and Testnet receipts                       |
| feat/accounting-commitment-sdk         | Bind exact trial rows to Testnet periods and gate Pages on Soroban checks                        | Three SDK tests, successful RPC replay and unsigned transaction rejection |
| refactor/ledger-fixtures               | Compress eight archival captures without losing transaction metadata                             | Byte comparison and 12-ledger replay                                      |
| feat/explorer-attestation-verification | Compare local statements against a publisher checkpoint                                          | Five samples and original/modified verification in Edge                   |
| docs/release-readiness                 | Document deployment, prepare SDK alpha.2, fix Windows contract tests and patch glob dependencies | Inspect packed exports and reproduce the verification commands            |

## After approval

Repository settings command for the maintainer

```sh
gh repo edit MoscowDev/stellarbooks --homepage https://moscowdev.github.io/stellarbooks/ --description "Double-entry accounting and reconciliation for Stellar with Soroban trial balance attestations" --add-topic stellar --add-topic soroban --add-topic double-entry-accounting --add-topic typescript --add-topic rust
```

The main branch CI workflow builds Pages and uploads it after checks. Confirm the verification form is visible at the public URL and repeat the example. From a clean approved main commit with passing CI, run the following commands in PowerShell only after publication approval.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd run check
pnpm.cmd run build:pages
pnpm.cmd --filter @stellarbooks-dev/sdk pack --pack-destination "$PWD/dist"
npm.cmd publish ./dist/stellarbooks-dev-sdk-0.1.0-alpha.2.tgz --tag alpha --access public
npm.cmd view @stellarbooks-dev/sdk@0.1.0-alpha.2 version
gh release create v0.1.0-alpha.2 ./dist/stellarbooks-dev-sdk-0.1.0-alpha.2.tgz --target (git rev-parse HEAD) --prerelease --title "StellarBooks 0.1.0-alpha.2" --notes "Verify trial balance statements against publisher-authorized Soroban Testnet checkpoints. Includes SDK and explorer support. See docs/ATTESTATION.md for the reproducible demo."
gh release view v0.1.0-alpha.2
```

Keep the alpha tag separate from latest. Update the evidence with the actual merged count, release and public links after verification.
