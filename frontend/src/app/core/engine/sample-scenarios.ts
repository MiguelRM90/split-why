import { CreateExpensePayload, Expense, Participant } from '../models/group.model';
import { SettlementPlan } from '../models/settlement.model';
import { calculateEqualSplits, createValidatedExactSplits } from './expense-split-calculator';
import { calculateSettlement } from './explainable-debt-simplifier';

export interface PlaygroundScenario {
  readonly id: 'mutual' | 'chain' | 'lisbon';
  readonly label: string;
  readonly summary: string;
  readonly currency: 'EUR';
  readonly participants: readonly Participant[];
  readonly expenses: readonly Expense[];
  readonly settlement: SettlementPlan;
}

function buildScenario(
  id: PlaygroundScenario['id'],
  label: string,
  summary: string,
  participants: readonly Participant[],
  specs: readonly {
    description: string;
    amountInCents: number;
    payerId: string;
    mode: 'Equal' | 'Exact';
    involvedIds?: readonly string[];
    exactMap?: ReadonlyMap<string, number>;
  }[]
): PlaygroundScenario {
  const byId = new Map(participants.map((p) => [p.id, p]));
  const expenses: Expense[] = specs.map((spec, idx) => {
    const payer = byId.get(spec.payerId)!;
    const splits =
      spec.mode === 'Exact' && spec.exactMap
        ? createValidatedExactSplits(spec.amountInCents, byId, spec.exactMap)
        : calculateEqualSplits(
            spec.amountInCents,
            spec.payerId,
            (spec.involvedIds ?? participants.map((p) => p.id)).map((pid) => byId.get(pid)!)
          );

    return {
      id: `demo-exp-${id}-${idx + 1}`,
      description: spec.description,
      amountInCents: spec.amountInCents,
      paidByParticipantId: payer.id,
      paidByParticipantName: payer.name,
      date: new Date(Date.UTC(2026, 11, 10 + idx)).toISOString(),
      splitMode: spec.mode,
      splits,
    };
  });

  return {
    id,
    label,
    summary,
    currency: 'EUR',
    participants,
    expenses,
    settlement: calculateSettlement(participants, expenses, 'EUR'),
  };
}

export const PLAYGROUND_SCENARIOS: readonly PlaygroundScenario[] = [
  buildScenario(
    'lisbon',
    '4-Friend Lisbon Trip',
    'Mutual offsets, an intermediary chain, and deterministic cent splitting in one trip.',
    [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
      { id: 'p-marta', name: 'Marta' },
      { id: 'p-diego', name: 'Diego' },
    ],
    [
      {
        description: 'Riverside Airbnb (4 nights)',
        amountInCents: 24000,
        payerId: 'p-ana',
        mode: 'Equal',
      },
      {
        description: 'Sintra Rental Car & Tolls',
        amountInCents: 10000,
        payerId: 'p-luis',
        mode: 'Equal',
        involvedIds: ['p-ana', 'p-luis', 'p-marta'],
      },
      {
        description: 'Time Out Market Dinner',
        amountInCents: 6400,
        payerId: 'p-marta',
        mode: 'Equal',
      },
      {
        description: 'Tram 28 Tickets for Ana & Luis',
        amountInCents: 1800,
        payerId: 'p-diego',
        mode: 'Equal',
        involvedIds: ['p-ana', 'p-luis'],
      },
    ]
  ),
  buildScenario(
    'mutual',
    'Mutual Offset',
    'Ana owes Luis €20.00 and Luis owes Ana €15.00 — cancelled down to €5.00.',
    [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
    ],
    [
      {
        description: 'Tapas Dinner',
        amountInCents: 2000,
        payerId: 'p-luis',
        mode: 'Exact',
        exactMap: new Map([['p-ana', 2000]]),
      },
      {
        description: 'Taxi Home',
        amountInCents: 1500,
        payerId: 'p-ana',
        mode: 'Exact',
        exactMap: new Map([['p-luis', 1500]]),
      },
    ]
  ),
  buildScenario(
    'chain',
    'Intermediary Chain',
    'Ana owes Luis €10.00 and Luis owes Marta €10.00 — Luis exits the equation.',
    [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
      { id: 'p-marta', name: 'Marta' },
    ],
    [
      {
        description: 'Specialty Coffee',
        amountInCents: 1000,
        payerId: 'p-luis',
        mode: 'Exact',
        exactMap: new Map([['p-ana', 1000]]),
      },
      {
        description: 'Museum Tickets',
        amountInCents: 1000,
        payerId: 'p-marta',
        mode: 'Exact',
        exactMap: new Map([['p-luis', 1000]]),
      },
    ]
  ),
];

export const SAMPLE_TRIP_SEED: {
  readonly groupName: string;
  readonly currency: 'EUR';
  readonly participantNames: readonly string[];
  readonly buildExpenses: (participants: readonly Participant[]) => readonly CreateExpensePayload[];
} = {
  groupName: 'Weekend in Lisbon',
  currency: 'EUR',
  participantNames: ['Ana', 'Luis', 'Marta', 'Diego'],
  buildExpenses: (participants) => {
    const byName = new Map(participants.map((p) => [p.name, p.id]));
    const ana = byName.get('Ana')!;
    const luis = byName.get('Luis')!;
    const marta = byName.get('Marta')!;
    const diego = byName.get('Diego')!;
    return [
      {
        description: 'Riverside Airbnb (4 nights)',
        amountInCents: 24000,
        paidByParticipantId: ana,
        splitMode: 'Equal',
        involvedParticipantIds: [ana, luis, marta, diego],
      },
      {
        description: 'Sintra Rental Car & Tolls',
        amountInCents: 10000,
        paidByParticipantId: luis,
        splitMode: 'Equal',
        involvedParticipantIds: [ana, luis, marta],
      },
      {
        description: 'Time Out Market Dinner',
        amountInCents: 6400,
        paidByParticipantId: marta,
        splitMode: 'Equal',
        involvedParticipantIds: [ana, luis, marta, diego],
      },
      {
        description: 'Tram 28 Tickets for Ana & Luis',
        amountInCents: 1800,
        paidByParticipantId: diego,
        splitMode: 'Equal',
        involvedParticipantIds: [ana, luis],
      },
    ];
  },
};
