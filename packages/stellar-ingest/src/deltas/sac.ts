import { Asset, StrKey, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { assetId, NATIVE_ASSET } from '@stellarbooks/core';
import type { ContractEventRecord } from '../types.js';

// Never trust an asset name supplied by an arbitrary contract. Bind it to the
// network-specific SAC and ignore unrelated or unsupported event shapes.
export function sacTransfers(meta: xdr.TransactionMeta, passphrase: string): ContractEventRecord[] {
  const events =
    meta.type === 'v4'
      ? meta.value.operations.flatMap((op) => op.events)
      : meta.type === 'v3'
        ? (meta.value.sorobanMeta?.events ?? [])
        : [];
  const out: ContractEventRecord[] = [];
  for (const event of events) {
    if (!event.contractId || event.type.name !== 'contract') continue;
    const { topics, data } = event.body.value;
    const [name, sender, recipient, label] = topics;
    if (
      topics.length !== 4 ||
      name?.type !== 'scvSymbol' ||
      sender?.type !== 'scvAddress' ||
      recipient?.type !== 'scvAddress' ||
      label?.type !== 'scvString' ||
      data.type !== 'scvI128'
    )
      continue;
    try {
      if (scValToNative(name) !== 'transfer') continue;
      const from: unknown = scValToNative(sender),
        to: unknown = scValToNative(recipient),
        units: unknown = scValToNative(data),
        id: unknown = scValToNative(label);
      if (
        typeof from !== 'string' ||
        typeof to !== 'string' ||
        from === to ||
        typeof units !== 'bigint' ||
        units <= 0n ||
        typeof id !== 'string'
      )
        continue;
      if (
        !/^[GC]/.test(from) ||
        !/^[GC]/.test(to) ||
        (!from.startsWith('G') && !to.startsWith('G'))
      )
        continue;
      const [code, issuer, ...rest] = id.split(':');
      if (rest.length || !code || (!issuer && id !== 'native')) continue;
      const token = issuer ? new Asset(code, issuer) : Asset.native();
      const contractId = StrKey.encodeContract(event.contractId.value);
      if (token.contractId(passphrase) !== contractId) continue;
      out.push({
        contractId,
        type: 'transfer',
        from,
        to,
        amountUnits: units,
        asset: issuer ? assetId({ kind: 'classic', code, issuer }) : NATIVE_ASSET,
      });
    } catch {
      continue;
    }
  }
  return out;
}
