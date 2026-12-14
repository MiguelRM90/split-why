import { Expense, Participant } from '../models/group.model';
import { calculateSettlement } from './explainable-debt-simplifier';
import { PLAYGROUND_SCENARIOS } from './sample-scenarios';

function makeDirectExpense(
  id: string,
  payer: Participant,
  debtor: Participant,
  amountInCents: number
): Expense {
  return {
    id,
    description: `Expense ${id}`,
    amountInCents,
    paidByParticipantId: payer.id,
    paidByParticipantName: payer.name,
    date: '2026-12-14T10:00:00.000Z',
    splitMode: 'Exact',
    splits: [
      {
        participantId: debtor.id,
        participantName: debtor.name,
        owedAmountInCents: amountInCents,
        hasRemainderCent: false,
      },
    ],
  };
}

describe('explainable-debt-simplifier', () => {
  const ana: Participant = { id: 'p-ana', name: 'Ana' };
  const luis: Participant = { id: 'p-luis', name: 'Luis' };
  const marta: Participant = { id: 'p-marta', name: 'Marta' };
  const diana: Participant = { id: 'p-diana', name: 'Diana' };

  it('emits a MutualOffset step and leaves net transfer on partial mutual debt', () => {
    const plan = calculateSettlement(
      [ana, luis],
      [
        makeDirectExpense('e1', luis, ana, 2000),
        makeDirectExpense('e2', ana, luis, 1500),
      ],
      'EUR'
    );

    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].kind).toBe('MutualOffset');
    expect(plan.steps[0].amountInCents).toBe(1500);
    expect(plan.finalTransfers).toEqual([
      {
        fromParticipantId: ana.id,
        fromParticipantName: 'Ana',
        toParticipantId: luis.id,
        toParticipantName: 'Luis',
        amountInCents: 500,
      },
    ]);
  });

  it('cancels equal mutual debts to zero transfers', () => {
    const plan = calculateSettlement(
      [ana, luis],
      [
        makeDirectExpense('e1', luis, ana, 1500),
        makeDirectExpense('e2', ana, luis, 1500),
      ],
      'EUR'
    );

    expect(plan.steps).toHaveLength(1);
    expect(plan.finalTransfers).toHaveLength(0);
    expect(plan.transfersSavedCount).toBe(2);
  });

  it('eliminates an intermediary in a transitive debt chain', () => {
    const plan = calculateSettlement(
      [ana, luis, marta],
      [
        makeDirectExpense('e1', luis, ana, 1000),
        makeDirectExpense('e2', marta, luis, 1000),
      ],
      'EUR'
    );

    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].kind).toBe('TransitiveElimination');
    expect(plan.finalTransfers).toHaveLength(1);
    expect(plan.finalTransfers[0].fromParticipantId).toBe(ana.id);
    expect(plan.finalTransfers[0].toParticipantId).toBe(marta.id);
    expect(plan.finalTransfers[0].amountInCents).toBe(1000);
  });

  it('reduces a 3-person circular debt to zero transfers', () => {
    const plan = calculateSettlement(
      [ana, luis, marta],
      [
        makeDirectExpense('e1', luis, ana, 1000),
        makeDirectExpense('e2', marta, luis, 1000),
        makeDirectExpense('e3', ana, marta, 1000),
      ],
      'EUR'
    );

    expect(plan.finalTransfers).toHaveLength(0);
    expect(plan.balances.every((b) => b.netBalanceInCents === 0)).toBe(true);
    expect(plan.steps.some((s) => s.kind === 'TransitiveElimination')).toBe(true);
    expect(plan.steps.some((s) => s.kind === 'MutualOffset')).toBe(true);
  });

  it('consolidates 2x2 crossed bipartite debts via GreedyConsolidation', () => {
    const plan = calculateSettlement(
      [ana, luis, marta, diana],
      [
        makeDirectExpense('e1', marta, ana, 500),
        makeDirectExpense('e2', diana, ana, 500),
        makeDirectExpense('e3', marta, luis, 500),
        makeDirectExpense('e4', diana, luis, 500),
      ],
      'EUR'
    );

    expect(plan.initialDirectDebts).toHaveLength(4);
    expect(plan.finalTransfers).toHaveLength(2);
    expect(plan.finalTransfers.every((t) => t.amountInCents === 1000)).toBe(true);
    expect(plan.steps.some((s) => s.kind === 'GreedyConsolidation')).toBe(true);
  });

  it('preserves exact net balances across the 4-friend Lisbon trip scenario', () => {
    const lisbon = PLAYGROUND_SCENARIOS.find((s) => s.id === 'lisbon')!;
    const { settlement } = lisbon;

    const netSum = settlement.balances.reduce((acc, b) => acc + b.netBalanceInCents, 0);
    expect(netSum).toBe(0);

    for (const balance of settlement.balances) {
      const received = settlement.finalTransfers
        .filter((t) => t.toParticipantId === balance.participantId)
        .reduce((acc, t) => acc + t.amountInCents, 0);
      const sent = settlement.finalTransfers
        .filter((t) => t.fromParticipantId === balance.participantId)
        .reduce((acc, t) => acc + t.amountInCents, 0);
      expect(received - sent).toBe(balance.netBalanceInCents);
    }
  });
});
