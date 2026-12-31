# Accounting checkpoints on Stellar Testnet

Contract `CA3YZOLBZGKP7YDDA2YYRSJ6VYPLEVUAJLLFBJUVPAQF3QKTV3A7WY3A`

Publisher `GA6EGXI7HIO36ZJ5VOS2K2PACM7SNFNHU5RTSIXUUBKAECLPAY5CSRUV`

| Receipt                                                                                                                 |  Ledger | Result                                                |
| ----------------------------------------------------------------------------------------------------------------------- | ------: | ----------------------------------------------------- |
| [Deploy](https://stellar.expert/explorer/testnet/tx/34775140af25e6021b2d190dc58724d6a7727726ed3335e686fde35f5b1a94a5)   | 6539939 | 3467-byte WASM                                        |
| [Register](https://stellar.expert/explorer/testnet/tx/f90fffae96c06c0b7de7aa24391f4b73a744e498dd5bf20a4606e9814990867a) | 6539973 | Registered event with publisher                       |
| [Publish](https://stellar.expert/explorer/testnet/tx/14ab10e0055dd98c3a74038b95f61342028858114d046ad4fcebb910f34aed63)  | 6539975 | Published event with publisher, start, end and digest |

The deployment uses WASM SHA-256 `fcd19382f93b7e3fa50dc34f2f48bfbe147161883e4d8c66bdf79094ed06479f`. The recorded trial digest is `52bfd2e5e5a6d84104503da5ff1eae227b84210e2e0eda277539d11880e6aa80` for ledger 5796891. The period describes the captured accounting input. Publication happened later.

## Reproduce without signing

After building from the root, run the following command.

```sh
node examples/attest.mjs CA3YZOLBZGKP7YDDA2YYRSJ6VYPLEVUAJLLFBJUVPAQF3QKTV3A7WY3A GA6EGXI7HIO36ZJ5VOS2K2PACM7SNFNHU5RTSIXUUBKAECLPAY5CSRUV
```

The script decodes captured Testnet XDR, inspects the wallet, checks reconciliation and zero suspense, exports two statements and compares them to the RPC result. Expect `original:true` and `tampered:false`. The explorer accepts the statement export, separate from the full Report JSON.

## Publish a fresh demonstration

Use a fresh Testnet account only. These PowerShell commands create a new contract and spend test funds. Keep the CLI identity outside the repository. Skip key generation for an existing funded alias.

```powershell
pnpm.cmd run build
$sample = node examples/attest.mjs | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Invalid sample' }
stellar keys generate sb-demo --network testnet --fund
$publisher = stellar keys address sb-demo
Push-Location contracts/attestation
cargo test --locked --lib
if ($LASTEXITCODE -ne 0) { throw 'Contract tests failed' }
stellar contract build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$id = stellar contract deploy --network testnet --source sb-demo --wasm target/wasm32v1-none/release/stellarbooks_attestation.wasm
Pop-Location
if ($LASTEXITCODE -ne 0) { throw 'Deployment failed' }
stellar contract invoke --network testnet --source sb-demo --id $id -- register --publisher $publisher
if ($LASTEXITCODE -ne 0) { throw 'Registration failed' }
stellar contract invoke --network testnet --source sb-demo --id $id -- publish --publisher $publisher --start $sample.start --end $sample.end --digest $sample.digest
if ($LASTEXITCODE -ne 0) { throw 'Publication failed' }
node examples/attest.mjs $id $publisher
```

## Protocol and limits

Registration is open and requires the publisher's authorization. Confirm their public key separately. The contract accepts one 32-byte digest per (publisher, inclusive start, inclusive end). Both bounds are positive u32 ledgers. Overlaps are allowed. There is no overwrite, delete or upgrade method. Use a separate publisher per book when periods coincide. Use get for exact retrieval, registered for membership, verify for digest equality and indexed Published events for history. Archive events outside RPC retention.

Version 1 hashes UTF-8 JSON.stringify of an array containing the literal stellarbooks/trial/v1, the Stellar Testnet passphrase, G wallet, start, end and sorted row strings. Each row string is itself JSON.stringify of [account, asset, debit, credit]. Sort by UTF-16 code units with duplicates preserved. Amounts are unsigned canonical base-10 minor-unit strings. SHA-256 output is lowercase hexadecimal. Wallet and financial rows stay local. Period, publisher and hash are public. Predictable statements may be guessable. Journal details outside the trial balance are not covered.

Persistent keys, contract instance and code have finite TTL. Monitor live-until ledgers and extend before expiry. Restore archived entries and code before use. Never treat an RPC failure as an empty period. Keep original statements and receipts independently. Testnet resets can erase history. Simulation trusts the selected Testnet RPC. The contract does not validate accounting classifications or financial accuracy.
