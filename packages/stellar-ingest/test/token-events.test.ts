import { Asset, Networks, xdr } from '@stellar/stellar-sdk';
import { expect, it } from 'vitest';
import { tokenEvent } from '../src/deltas/sac.js';
import { extractEvents } from '../src/index.js';
import { assetId, freelancerTemplate, mapEvents, computeBalances } from '@stellarbooks-dev/core';

const wallet = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
const other = 'GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG';
const contract = 'CCS2SLLUZL6NTDK6FJWACLR3ZBO6I6F4C5SUYKF47GHMV576NZS5AXIS';
const trusted = new Set([contract]);
const issued = new Asset('USD', other);
function event(
  name: string,
  amount: string,
  sac = false,
  mapped = false,
  label = 'USD:',
  type = 'contract',
) {
  const topics = [
    { symbol: name },
    { address: wallet },
    ...(name === 'transfer' ? [{ address: other }] : []),
    ...(sac ? [{ string: label + other }] : []),
  ];
  const data = mapped
    ? { map: [{ key: { symbol: 'amount' }, val: { i128: amount } }] }
    : { i128: amount };
  return xdr.ContractEvent.fromJson({
    ext: 'v0',
    contract_id: sac ? issued.contractId(Networks.TESTNET) : contract,
    type,
    body: { v0: { topics, data } },
  });
}
it.each(['transfer', 'mint', 'burn', 'clawback'])(
  'binds %s to the emitting contract or verified SAC',
  (name) => {
    const custom = event(name, '9007199254740993', false, true);
    expect(tokenEvent(custom, Networks.TESTNET, trusted, true)).toMatchObject({
      type: name,
      amountUnits: 9007199254740993n,
      asset: 'sep41:' + contract,
    });
    expect(tokenEvent(custom, Networks.TESTNET, new Set(), true)).toBeUndefined();
    const sac = event(name, '12', true);
    expect(tokenEvent(sac, Networks.TESTNET, trusted, true)?.asset).toBe('classic:USD:' + other);
    expect(
      tokenEvent(event(name, '12', true, false, 'EUR:'), Networks.TESTNET, trusted, true),
    ).toBeUndefined();
    expect(
      tokenEvent(
        event(name, '12', true, false, 'USD:', 'diagnostic'),
        Networks.TESTNET,
        trusted,
        true,
      ),
    ).toBeUndefined();
    expect(tokenEvent(sac, Networks.PUBLIC, trusted, true)).toBeUndefined();
    expect(tokenEvent(event(name, '-1'), Networks.TESTNET, trusted, true)).toBeUndefined();
  },
);
it.each([true, false])('books net mint and burn once (SAC %s)', (sac) => {
  const contractEvents = [
    tokenEvent(event('mint', '100', sac), Networks.TESTNET, trusted, true),
    tokenEvent(event('burn', '40', sac), Networks.TESTNET, trusted, true),
  ].filter((v) => v !== undefined);
  const trackedWallets = new Set([wallet]);
  const events = extractEvents(
    {
      network: 'testnet',
      sequence: 12,
      ledgerCloseTime: '2026-01-01T00:00:00.000Z',
      transactions: [
        {
          txHash: 'a'.repeat(64),
          txIndex: 0,
          feeBump: false,
          feePayer: other,
          feeCharged: 100n,
          successful: true,
          operations: [],
          deltasComplete: true,
          deltas: sac
            ? [
                {
                  wallet,
                  asset: assetId({ kind: 'classic', code: 'USD', issuer: other }),
                  deltaUnits: 60n,
                },
              ]
            : [],
          contractEvents,
        },
      ],
    },
    trackedWallets,
  );
  expect(events.map((e) => e.kind)).toEqual(['transfer', 'transfer']);
  const { chart, ruleSet } = freelancerTemplate();
  const result = mapEvents(events, ruleSet, { chart, trackedWallets });
  expect(result.failures).toEqual([]);
  expect(
    computeBalances(result.entries).find((b) => b.account === chart.system.wallets)?.units,
  ).toBe(60n);
});
