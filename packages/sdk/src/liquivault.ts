import { StrKey } from '@stellar/stellar-sdk';
import type { AssetId } from '@stellarbooks-dev/core';
import type { inspect } from './index.js';

/** Merchant-side event returned by the LiquiVault SDK's decodeLiquiVaultEvent. */
export interface FactoredInvoice {
  /** Factoring escrow event name. */
  readonly name: 'factored';
  /** Protocol invoice identifier. */
  readonly invoiceId: bigint;
  /** Public account paid by the liquidity pool. */
  readonly merchant: string;
  /** Invoice amount before discount. */
  readonly faceValue: bigint;
  /** Amount transferred to the merchant. */
  readonly netPayout: bigint;
  /** Difference between invoice and payout. */
  readonly totalDiscount: bigint;
}

/** Link a decoded event from a trusted escrow to exactly one booked payout.
 * The caller verifies the escrow event and supplies the same transaction hash,
 * configured liquidity pool (transfer sender) and configured asset.
 * This does not create an additional revenue posting.
 */
export function matchFactoringPayout(
  report: ReturnType<typeof inspect>,
  invoice: FactoredInvoice | null,
  txHash: string,
  liquidityPool: string,
  asset: AssetId,
) {
  if (
    !StrKey.isValidContract(liquidityPool) ||
    invoice?.name !== 'factored' ||
    invoice.merchant !== report.wallet ||
    invoice.netPayout <= 0n ||
    invoice.totalDiscount < 0n ||
    invoice.faceValue !== invoice.netPayout + invoice.totalDiscount
  )
    return null;
  const matches = report.events.filter(
    (e) =>
      e.kind === 'transfer' &&
      e.via === 'contract_transfer' &&
      e.direction === 'in' &&
      e.counterparty === liquidityPool &&
      e.wallet === invoice.merchant &&
      e.source.txHash === txHash &&
      e.amount.asset === asset &&
      e.amount.units === invoice.netPayout,
  );
  const position = matches[0]?.source;
  if (matches.length !== 1 || !position) return null;
  const entries = report.entries.filter(
    ({ source }) =>
      source?.txHash === txHash &&
      source.stage === position.stage &&
      source.opIndex === position.opIndex &&
      source.eventIndex === position.eventIndex,
  );
  const entry = entries[0];
  if (entries.length !== 1 || !entry) return null;
  return { invoiceId: invoice.invoiceId, sourceKey: entry.sourceKey, postingKey: entry.postingKey };
}
