export function match(report, instruction, direction, used) {
  const candidates = report.events.filter(
    (e) =>
      e.kind === 'transfer' &&
      e.via === 'payment' &&
      e.direction === direction &&
      e.source.txHash === instruction.txHash &&
      (direction === 'in' ? e.wallet : e.counterparty) === instruction.recipient &&
      (direction === 'in' ? e.counterparty : e.wallet) === instruction.payer &&
      e.amount.asset === instruction.asset &&
      e.amount.units === instruction.units,
  );
  if (candidates.length !== 1) return null;
  const position = candidates[0].source;
  const entries = report.entries.filter(
    ({ source: s }) =>
      s?.txHash === position.txHash &&
      s.stage === position.stage &&
      s.opIndex === position.opIndex &&
      s.eventIndex === position.eventIndex,
  );
  if (entries.length !== 1 || used.has(entries[0].sourceKey)) return null;
  used.add(entries[0].sourceKey);
  return entries[0].sourceKey;
}
