import { Asset, StrKey, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { assetId, NATIVE_ASSET } from '@stellarbooks-dev/core';
import type { ContractEventRecord } from '../types.js';

function quantity(data: xdr.ScVal): bigint | undefined {
  let amount: xdr.ScVal | undefined;
  if (data.type === 'scvMap') {
    for (const { key, val } of data.value ?? []) {
      if (key.type !== 'scvSymbol') return;
      if (scValToNative(key) !== 'amount') continue;
      if (amount) return;
      amount = val;
    }
  } else amount = data;
  if (amount?.type !== 'scvI128') return;
  const units: unknown = scValToNative(amount);
  return typeof units === 'bigint' && units > 0n ? units : undefined;
}

function address(v: xdr.ScVal | undefined) {
  if (v?.type !== 'scvAddress') return;
  const id: unknown = scValToNative(v);
  if (typeof id === 'string' && (StrKey.isValidEd25519PublicKey(id) || StrKey.isValidContract(id)))
    return id;
  return undefined;
}

function verifiedAsset(label: xdr.ScVal | undefined, contractId: string, passphrase: string) {
  if (label?.type !== 'scvString') return;
  const id: unknown = scValToNative(label);
  if (typeof id !== 'string') return;
  if (id === 'native')
    return Asset.native().contractId(passphrase) === contractId ? NATIVE_ASSET : undefined;
  const [code, issuer, ...extra] = id.split(':');
  if (
    !code ||
    !issuer ||
    extra.length ||
    new Asset(code, issuer).contractId(passphrase) !== contractId
  )
    return;
  return assetId({ kind: 'classic', code, issuer });
}

// Only trust custom contracts explicitly selected by the caller. A SAC must
// independently match the address derived from its label and network.
export function tokenEvent(
  event: xdr.ContractEvent,
  passphrase: string,
  contracts: ReadonlySet<string>,
  sac: boolean,
): ContractEventRecord | undefined {
  if (!event.contractId || event.type.name !== 'contract') return;
  const { topics, data } = event.body.value;
  const [name, a, b] = topics;
  if (name?.type !== 'scvSymbol') return;
  try {
    const type: unknown = scValToNative(name);
    if (type !== 'transfer' && type !== 'mint' && type !== 'burn' && type !== 'clawback') return;
    const size = type === 'transfer' ? 3 : 2;
    const contractId = StrKey.encodeContract(event.contractId.value);
    const asset =
      topics.length === size && contracts.has(contractId)
        ? assetId({ kind: 'sep41', contract: contractId })
        : sac && topics.length === size + 1
          ? verifiedAsset(topics[size], contractId, passphrase)
          : undefined;
    if (!asset) return;
    const amountUnits = quantity(data),
      first = address(a);
    if (!amountUnits || !first) return;
    const common = { contractId, amountUnits, asset };
    if (type === 'transfer') {
      const to = address(b);
      if (!to || first === to || (!first.startsWith('G') && !to.startsWith('G'))) return;
      return { ...common, type, from: first, to };
    }
    if (!first.startsWith('G')) return;
    return type === 'mint' ? { ...common, type, to: first } : { ...common, type, from: first };
  } catch {
    return undefined;
  }
}

export function tokenEvents(
  meta: xdr.TransactionMeta,
  passphrase: string,
  contracts: ReadonlySet<string>,
  sac: boolean,
): ContractEventRecord[] {
  const events =
    meta.type === 'v4'
      ? meta.value.operations.flatMap((op) => op.events)
      : meta.type === 'v3'
        ? (meta.value.sorobanMeta?.events ?? [])
        : [];
  return events.flatMap((event) => tokenEvent(event, passphrase, contracts, sac) ?? []);
}
