import { CreateExpensePayload, Expense, Participant } from '../models/group.model';
import { SettlementPlan } from '../models/settlement.model';

export interface PlaygroundScenario {
  readonly id: 'mutual' | 'chain' | 'lisbon';
  readonly label: string;
  readonly summary: string;
  readonly currency: 'EUR';
  readonly participants: readonly Participant[];
  readonly expenses: readonly Expense[];
  readonly settlement: SettlementPlan;
}

export const PLAYGROUND_SCENARIOS: readonly PlaygroundScenario[] = [
  {
    id: 'lisbon',
    label: '4-Friend Lisbon Trip',
    summary: 'Mutual offsets, an intermediary chain, and deterministic cent splitting in one trip.',
    currency: 'EUR',
    participants: [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
      { id: 'p-marta', name: 'Marta' },
      { id: 'p-diego', name: 'Diego' },
    ],
    expenses: [
      {
        id: 'demo-exp-lisbon-1',
        description: 'Riverside Airbnb (4 nights)',
        amountInCents: 24000,
        paidByParticipantId: 'p-ana',
        paidByParticipantName: 'Ana',
        date: '2026-12-10T00:00:00.000Z',
        splitMode: 'Equal',
        splits: [
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 6000,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-diego',
            participantName: 'Diego',
            owedAmountInCents: 6000,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 6000,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-marta',
            participantName: 'Marta',
            owedAmountInCents: 6000,
            hasRemainderCent: false,
          },
        ],
      },
      {
        id: 'demo-exp-lisbon-2',
        description: 'Sintra Rental Car & Tolls',
        amountInCents: 10000,
        paidByParticipantId: 'p-luis',
        paidByParticipantName: 'Luis',
        date: '2026-12-11T00:00:00.000Z',
        splitMode: 'Equal',
        splits: [
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 3334,
            hasRemainderCent: true,
          },
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 3333,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-marta',
            participantName: 'Marta',
            owedAmountInCents: 3333,
            hasRemainderCent: false,
          },
        ],
      },
      {
        id: 'demo-exp-lisbon-3',
        description: 'Time Out Market Dinner',
        amountInCents: 6400,
        paidByParticipantId: 'p-marta',
        paidByParticipantName: 'Marta',
        date: '2026-12-12T00:00:00.000Z',
        splitMode: 'Equal',
        splits: [
          {
            participantId: 'p-marta',
            participantName: 'Marta',
            owedAmountInCents: 1600,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 1600,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-diego',
            participantName: 'Diego',
            owedAmountInCents: 1600,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 1600,
            hasRemainderCent: false,
          },
        ],
      },
      {
        id: 'demo-exp-lisbon-4',
        description: 'Tram 28 Tickets for Ana & Luis',
        amountInCents: 1800,
        paidByParticipantId: 'p-diego',
        paidByParticipantName: 'Diego',
        date: '2026-12-13T00:00:00.000Z',
        splitMode: 'Equal',
        splits: [
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 900,
            hasRemainderCent: false,
          },
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 900,
            hasRemainderCent: false,
          },
        ],
      },
    ],
    settlement: {
      totalExpensesInCents: 42200,
      expenseCount: 4,
      balances: [
        {
          participantId: 'p-ana',
          participantName: 'Ana',
          totalPaidInCents: 24000,
          totalOwedInCents: 11833,
          netBalanceInCents: 12167,
        },
        {
          participantId: 'p-diego',
          participantName: 'Diego',
          totalPaidInCents: 1800,
          totalOwedInCents: 7600,
          netBalanceInCents: -5800,
        },
        {
          participantId: 'p-luis',
          participantName: 'Luis',
          totalPaidInCents: 10000,
          totalOwedInCents: 11834,
          netBalanceInCents: -1834,
        },
        {
          participantId: 'p-marta',
          participantName: 'Marta',
          totalPaidInCents: 6400,
          totalOwedInCents: 10933,
          netBalanceInCents: -4533,
        },
      ],
      initialDirectDebts: [
        {
          fromParticipantId: 'p-diego',
          fromParticipantName: 'Diego',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 6000,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 6000,
        },
        {
          fromParticipantId: 'p-marta',
          fromParticipantName: 'Marta',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 6000,
        },
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-luis',
          toParticipantName: 'Luis',
          amountInCents: 3333,
        },
        {
          fromParticipantId: 'p-marta',
          fromParticipantName: 'Marta',
          toParticipantId: 'p-luis',
          toParticipantName: 'Luis',
          amountInCents: 3333,
        },
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-marta',
          toParticipantName: 'Marta',
          amountInCents: 1600,
        },
        {
          fromParticipantId: 'p-diego',
          fromParticipantName: 'Diego',
          toParticipantId: 'p-marta',
          toParticipantName: 'Marta',
          amountInCents: 1600,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-marta',
          toParticipantName: 'Marta',
          amountInCents: 1600,
        },
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-diego',
          toParticipantName: 'Diego',
          amountInCents: 900,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-diego',
          toParticipantName: 'Diego',
          amountInCents: 900,
        },
      ],
      steps: [
        {
          stepNumber: 1,
          kind: 'MutualOffset',
          title: 'Mutual offset: Luis ↔ Ana',
          explanation:
            'Luis owed Ana €60.00 and Ana owed Luis €33.33. Cancelling €33.33 leaves Luis paying Ana €26.67.',
          amountInCents: 3333,
          involvedParticipantIds: ['p-luis', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6000,
            },
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 3333,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 2667,
            },
          ],
        },
        {
          stepNumber: 2,
          kind: 'MutualOffset',
          title: 'Mutual offset: Marta ↔ Ana',
          explanation:
            'Marta owed Ana €60.00 and Ana owed Marta €16.00. Cancelling €16.00 leaves Marta paying Ana €44.00.',
          amountInCents: 1600,
          involvedParticipantIds: ['p-marta', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6000,
            },
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-marta',
              toParticipantName: 'Marta',
              amountInCents: 1600,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 4400,
            },
          ],
        },
        {
          stepNumber: 3,
          kind: 'MutualOffset',
          title: 'Mutual offset: Marta ↔ Luis',
          explanation:
            'Marta owed Luis €33.33 and Luis owed Marta €16.00. Cancelling €16.00 leaves Marta paying Luis €17.33.',
          amountInCents: 1600,
          involvedParticipantIds: ['p-marta', 'p-luis'],
          removedDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 3333,
            },
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-marta',
              toParticipantName: 'Marta',
              amountInCents: 1600,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 1733,
            },
          ],
        },
        {
          stepNumber: 4,
          kind: 'MutualOffset',
          title: 'Mutual offset: Diego ↔ Ana',
          explanation:
            'Diego owed Ana €60.00 and Ana owed Diego €9.00. Cancelling €9.00 leaves Diego paying Ana €51.00.',
          amountInCents: 900,
          involvedParticipantIds: ['p-diego', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6000,
            },
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-diego',
              toParticipantName: 'Diego',
              amountInCents: 900,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 5100,
            },
          ],
        },
        {
          stepNumber: 5,
          kind: 'TransitiveElimination',
          title: 'Intermediary removed: Luis',
          explanation:
            'Marta owed Luis €17.33 while Luis owed Ana €26.67. Removing Luis as an intermediary shifts €17.33 directly from Marta to Ana.',
          amountInCents: 1733,
          involvedParticipantIds: ['p-marta', 'p-luis', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 1733,
            },
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 2667,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6133,
            },
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 934,
            },
          ],
        },
        {
          stepNumber: 6,
          kind: 'TransitiveElimination',
          title: 'Intermediary removed: Marta',
          explanation:
            'Diego owed Marta €16.00 while Marta owed Ana €61.33. Removing Marta as an intermediary shifts €16.00 directly from Diego to Ana.',
          amountInCents: 1600,
          involvedParticipantIds: ['p-diego', 'p-marta', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-marta',
              toParticipantName: 'Marta',
              amountInCents: 1600,
            },
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6133,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6700,
            },
            {
              fromParticipantId: 'p-marta',
              fromParticipantName: 'Marta',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 4533,
            },
          ],
        },
        {
          stepNumber: 7,
          kind: 'TransitiveElimination',
          title: 'Intermediary removed: Diego',
          explanation:
            'Luis owed Diego €9.00 while Diego owed Ana €67.00. Removing Diego as an intermediary shifts €9.00 directly from Luis to Ana.',
          amountInCents: 900,
          involvedParticipantIds: ['p-luis', 'p-diego', 'p-ana'],
          removedDebts: [
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-diego',
              toParticipantName: 'Diego',
              amountInCents: 900,
            },
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 6700,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 1834,
            },
            {
              fromParticipantId: 'p-diego',
              fromParticipantName: 'Diego',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 5800,
            },
          ],
        },
      ],
      finalTransfers: [
        {
          fromParticipantId: 'p-diego',
          fromParticipantName: 'Diego',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 5800,
        },
        {
          fromParticipantId: 'p-marta',
          fromParticipantName: 'Marta',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 4533,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 1834,
        },
      ],
      transfersSavedCount: 7,
    },
  },
  {
    id: 'mutual',
    label: 'Mutual Offset',
    summary: 'Ana owes Luis €20.00 and Luis owes Ana €15.00 — cancelled down to €5.00.',
    currency: 'EUR',
    participants: [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
    ],
    expenses: [
      {
        id: 'demo-exp-mutual-1',
        description: 'Tapas Dinner',
        amountInCents: 2000,
        paidByParticipantId: 'p-luis',
        paidByParticipantName: 'Luis',
        date: '2026-12-10T00:00:00.000Z',
        splitMode: 'Exact',
        splits: [
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 2000,
            hasRemainderCent: false,
          },
        ],
      },
      {
        id: 'demo-exp-mutual-2',
        description: 'Taxi Home',
        amountInCents: 1500,
        paidByParticipantId: 'p-ana',
        paidByParticipantName: 'Ana',
        date: '2026-12-11T00:00:00.000Z',
        splitMode: 'Exact',
        splits: [
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 1500,
            hasRemainderCent: false,
          },
        ],
      },
    ],
    settlement: {
      totalExpensesInCents: 3500,
      expenseCount: 2,
      balances: [
        {
          participantId: 'p-ana',
          participantName: 'Ana',
          totalPaidInCents: 1500,
          totalOwedInCents: 2000,
          netBalanceInCents: -500,
        },
        {
          participantId: 'p-luis',
          participantName: 'Luis',
          totalPaidInCents: 2000,
          totalOwedInCents: 1500,
          netBalanceInCents: 500,
        },
      ],
      initialDirectDebts: [
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-luis',
          toParticipantName: 'Luis',
          amountInCents: 2000,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-ana',
          toParticipantName: 'Ana',
          amountInCents: 1500,
        },
      ],
      steps: [
        {
          stepNumber: 1,
          kind: 'MutualOffset',
          title: 'Mutual offset: Ana ↔ Luis',
          explanation:
            'Ana owed Luis €20.00 and Luis owed Ana €15.00. Cancelling €15.00 leaves Ana paying Luis €5.00.',
          amountInCents: 1500,
          involvedParticipantIds: ['p-ana', 'p-luis'],
          removedDebts: [
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 2000,
            },
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-ana',
              toParticipantName: 'Ana',
              amountInCents: 1500,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 500,
            },
          ],
        },
      ],
      finalTransfers: [
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-luis',
          toParticipantName: 'Luis',
          amountInCents: 500,
        },
      ],
      transfersSavedCount: 1,
    },
  },
  {
    id: 'chain',
    label: 'Intermediary Chain',
    summary: 'Ana owes Luis €10.00 and Luis owes Marta €10.00 — Luis exits the equation.',
    currency: 'EUR',
    participants: [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
      { id: 'p-marta', name: 'Marta' },
    ],
    expenses: [
      {
        id: 'demo-exp-chain-1',
        description: 'Specialty Coffee',
        amountInCents: 1000,
        paidByParticipantId: 'p-luis',
        paidByParticipantName: 'Luis',
        date: '2026-12-10T00:00:00.000Z',
        splitMode: 'Exact',
        splits: [
          {
            participantId: 'p-ana',
            participantName: 'Ana',
            owedAmountInCents: 1000,
            hasRemainderCent: false,
          },
        ],
      },
      {
        id: 'demo-exp-chain-2',
        description: 'Museum Tickets',
        amountInCents: 1000,
        paidByParticipantId: 'p-marta',
        paidByParticipantName: 'Marta',
        date: '2026-12-11T00:00:00.000Z',
        splitMode: 'Exact',
        splits: [
          {
            participantId: 'p-luis',
            participantName: 'Luis',
            owedAmountInCents: 1000,
            hasRemainderCent: false,
          },
        ],
      },
    ],
    settlement: {
      totalExpensesInCents: 2000,
      expenseCount: 2,
      balances: [
        {
          participantId: 'p-ana',
          participantName: 'Ana',
          totalPaidInCents: 0,
          totalOwedInCents: 1000,
          netBalanceInCents: -1000,
        },
        {
          participantId: 'p-luis',
          participantName: 'Luis',
          totalPaidInCents: 1000,
          totalOwedInCents: 1000,
          netBalanceInCents: 0,
        },
        {
          participantId: 'p-marta',
          participantName: 'Marta',
          totalPaidInCents: 1000,
          totalOwedInCents: 0,
          netBalanceInCents: 1000,
        },
      ],
      initialDirectDebts: [
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-luis',
          toParticipantName: 'Luis',
          amountInCents: 1000,
        },
        {
          fromParticipantId: 'p-luis',
          fromParticipantName: 'Luis',
          toParticipantId: 'p-marta',
          toParticipantName: 'Marta',
          amountInCents: 1000,
        },
      ],
      steps: [
        {
          stepNumber: 1,
          kind: 'TransitiveElimination',
          title: 'Intermediary removed: Luis',
          explanation:
            'Ana owed Luis €10.00 while Luis owed Marta €10.00. Removing Luis as an intermediary shifts €10.00 directly from Ana to Marta.',
          amountInCents: 1000,
          involvedParticipantIds: ['p-ana', 'p-luis', 'p-marta'],
          removedDebts: [
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-luis',
              toParticipantName: 'Luis',
              amountInCents: 1000,
            },
            {
              fromParticipantId: 'p-luis',
              fromParticipantName: 'Luis',
              toParticipantId: 'p-marta',
              toParticipantName: 'Marta',
              amountInCents: 1000,
            },
          ],
          resultingDebts: [
            {
              fromParticipantId: 'p-ana',
              fromParticipantName: 'Ana',
              toParticipantId: 'p-marta',
              toParticipantName: 'Marta',
              amountInCents: 1000,
            },
          ],
        },
      ],
      finalTransfers: [
        {
          fromParticipantId: 'p-ana',
          fromParticipantName: 'Ana',
          toParticipantId: 'p-marta',
          toParticipantName: 'Marta',
          amountInCents: 1000,
        },
      ],
      transfersSavedCount: 1,
    },
  },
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
