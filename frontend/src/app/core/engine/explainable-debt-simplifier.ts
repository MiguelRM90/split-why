import { Expense, Participant } from '../models/group.model';
import {
  DebtEdge,
  ParticipantBalance,
  SettlementPlan,
  SimplificationStep,
} from '../models/settlement.model';
import { formatCents } from './money-format.util';

interface MutableBalance {
  readonly participant: Participant;
  remainingCents: number;
}

export function calculateSettlement(
  participants: readonly Participant[],
  expenses: readonly Expense[],
  currency = 'EUR'
): SettlementPlan {
  if (participants.length === 0) {
    return {
      totalExpensesInCents: 0,
      expenseCount: expenses.length,
      balances: [],
      initialDirectDebts: [],
      steps: [],
      finalTransfers: [],
      transfersSavedCount: 0,
    };
  }

  const orderedParticipants = [...participants].sort((a, b) => {
    const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'accent' });
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  const count = orderedParticipants.length;
  const indexById = new Map<string, number>();
  orderedParticipants.forEach((p, idx) => indexById.set(p.id, idx));

  const totalPaid = new Array<number>(count).fill(0);
  const totalOwed = new Array<number>(count).fill(0);
  const matrix: number[][] = Array.from({ length: count }, () => new Array<number>(count).fill(0));
  let totalExpensesInCents = 0;

  for (const expense of expenses) {
    totalExpensesInCents += expense.amountInCents;
    const payerIdx = indexById.get(expense.paidByParticipantId);
    if (payerIdx === undefined) {
      continue;
    }

    totalPaid[payerIdx] += expense.amountInCents;

    for (const split of expense.splits) {
      const debtorIdx = indexById.get(split.participantId);
      if (debtorIdx === undefined || split.owedAmountInCents <= 0) {
        continue;
      }

      totalOwed[debtorIdx] += split.owedAmountInCents;
      if (debtorIdx !== payerIdx) {
        matrix[debtorIdx][payerIdx] += split.owedAmountInCents;
      }
    }
  }

  const balances: ParticipantBalance[] = orderedParticipants.map((p, idx) => ({
    participantId: p.id,
    participantName: p.name,
    totalPaidInCents: totalPaid[idx],
    totalOwedInCents: totalOwed[idx],
    netBalanceInCents: totalPaid[idx] - totalOwed[idx],
  }));

  const initialDirectDebts = extractEdges(matrix, orderedParticipants);
  const steps: SimplificationStep[] = [];

  // Termination invariant:
  // Step A strictly decreases positive directed edge count;
  // Step B strictly decreases total graph weight sum(matrix) by delta >= 1.
  while (true) {
    if (tryApplyMutualOffset(matrix, orderedParticipants, currency, steps)) {
      continue;
    }

    if (tryApplyTransitiveElimination(matrix, orderedParticipants, currency, steps)) {
      continue;
    }

    break;
  }

  const remainingEdges = extractEdges(matrix, orderedParticipants);
  const greedyEdges = buildGreedyTransfers(orderedParticipants, balances);

  let finalTransfers: DebtEdge[];
  if (greedyEdges.length < remainingEdges.length) {
    const consolidatedAmount = remainingEdges.reduce((acc, e) => acc + e.amountInCents, 0);
    const involvedIds = Array.from(
      new Set([
        ...remainingEdges.flatMap((e) => [e.fromParticipantId, e.toParticipantId]),
        ...greedyEdges.flatMap((e) => [e.fromParticipantId, e.toParticipantId]),
      ])
    );

    steps.push({
      stepNumber: steps.length + 1,
      kind: 'GreedyConsolidation',
      title: 'Net-balance consolidation',
      explanation: `Matching remaining net balances directly reduces ${remainingEdges.length} overlapping IOUs down to ${greedyEdges.length} final transfers.`,
      amountInCents: consolidatedAmount,
      involvedParticipantIds: involvedIds,
      removedDebts: remainingEdges,
      resultingDebts: greedyEdges,
    });

    finalTransfers = greedyEdges;
  } else {
    finalTransfers = remainingEdges;
  }

  return {
    totalExpensesInCents,
    expenseCount: expenses.length,
    balances,
    initialDirectDebts,
    steps,
    finalTransfers,
    transfersSavedCount: Math.max(0, initialDirectDebts.length - finalTransfers.length),
  };
}

function tryApplyMutualOffset(
  matrix: number[][],
  participants: readonly Participant[],
  currency: string,
  steps: SimplificationStep[]
): boolean {
  const count = participants.length;
  let bestI = -1;
  let bestJ = -1;
  let bestDelta = 0;

  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const delta = Math.min(matrix[i][j], matrix[j][i]);
      if (delta > bestDelta) {
        bestDelta = delta;
        bestI = i;
        bestJ = j;
      }
    }
  }

  if (bestDelta <= 0) {
    return false;
  }

  const u = matrix[bestI][bestJ] >= matrix[bestJ][bestI] ? bestI : bestJ;
  const v = u === bestI ? bestJ : bestI;

  const beforeUV = matrix[u][v];
  const beforeVU = matrix[v][u];
  matrix[u][v] -= bestDelta;
  matrix[v][u] -= bestDelta;

  const uPart = participants[u];
  const vPart = participants[v];

  const removedDebts: DebtEdge[] = [
    createEdge(uPart, vPart, beforeUV),
    createEdge(vPart, uPart, beforeVU),
  ];

  const resultingDebts: DebtEdge[] =
    matrix[u][v] > 0 ? [createEdge(uPart, vPart, matrix[u][v])] : [];

  const deltaFormatted = formatCents(bestDelta, currency);
  const explanation =
    matrix[u][v] > 0
      ? `${uPart.name} owed ${vPart.name} ${formatCents(beforeUV, currency)} and ${vPart.name} owed ${uPart.name} ${formatCents(beforeVU, currency)}. Cancelling ${deltaFormatted} leaves ${uPart.name} paying ${vPart.name} ${formatCents(matrix[u][v], currency)}.`
      : `${uPart.name} and ${vPart.name} owed each other ${deltaFormatted}. Both debts cancel out completely.`;

  steps.push({
    stepNumber: steps.length + 1,
    kind: 'MutualOffset',
    title: `Mutual offset: ${uPart.name} ↔ ${vPart.name}`,
    explanation,
    amountInCents: bestDelta,
    involvedParticipantIds: [uPart.id, vPart.id],
    removedDebts,
    resultingDebts,
  });

  return true;
}

function tryApplyTransitiveElimination(
  matrix: number[][],
  participants: readonly Participant[],
  currency: string,
  steps: SimplificationStep[]
): boolean {
  const count = participants.length;
  let bestA = -1;
  let bestB = -1;
  let bestC = -1;
  let bestDelta = 0;

  for (let a = 0; a < count; a++) {
    for (let b = 0; b < count; b++) {
      if (a === b || matrix[a][b] <= 0) {
        continue;
      }

      for (let c = 0; c < count; c++) {
        if (c === a || c === b || matrix[b][c] <= 0) {
          continue;
        }

        const delta = Math.min(matrix[a][b], matrix[b][c]);
        if (delta > bestDelta) {
          bestDelta = delta;
          bestA = a;
          bestB = b;
          bestC = c;
        }
      }
    }
  }

  if (bestDelta <= 0) {
    return false;
  }

  const aPart = participants[bestA];
  const bPart = participants[bestB];
  const cPart = participants[bestC];

  const beforeAB = matrix[bestA][bestB];
  const beforeBC = matrix[bestB][bestC];

  matrix[bestA][bestB] -= bestDelta;
  matrix[bestB][bestC] -= bestDelta;
  matrix[bestA][bestC] += bestDelta;

  const removedDebts: DebtEdge[] = [
    createEdge(aPart, bPart, beforeAB),
    createEdge(bPart, cPart, beforeBC),
  ];

  const resultingDebts: DebtEdge[] = [createEdge(aPart, cPart, matrix[bestA][bestC])];
  if (matrix[bestA][bestB] > 0) {
    resultingDebts.push(createEdge(aPart, bPart, matrix[bestA][bestB]));
  }
  if (matrix[bestB][bestC] > 0) {
    resultingDebts.push(createEdge(bPart, cPart, matrix[bestB][bestC]));
  }

  const deltaFormatted = formatCents(bestDelta, currency);
  const explanation = `${aPart.name} owed ${bPart.name} ${formatCents(beforeAB, currency)} while ${bPart.name} owed ${cPart.name} ${formatCents(beforeBC, currency)}. Removing ${bPart.name} as an intermediary shifts ${deltaFormatted} directly from ${aPart.name} to ${cPart.name}.`;

  steps.push({
    stepNumber: steps.length + 1,
    kind: 'TransitiveElimination',
    title: `Intermediary removed: ${bPart.name}`,
    explanation,
    amountInCents: bestDelta,
    involvedParticipantIds: [aPart.id, bPart.id, cPart.id],
    removedDebts,
    resultingDebts,
  });

  return true;
}

function buildGreedyTransfers(
  participants: readonly Participant[],
  balances: readonly ParticipantBalance[]
): DebtEdge[] {
  const byId = new Map<string, Participant>(participants.map((p) => [p.id, p]));

  const debtors: MutableBalance[] = balances
    .filter((b) => b.netBalanceInCents < 0)
    .map((b) => ({
      participant: byId.get(b.participantId)!,
      remainingCents: -b.netBalanceInCents,
    }))
    .sort((a, b) => compareMutableBalanceDesc(a, b));

  const creditors: MutableBalance[] = balances
    .filter((b) => b.netBalanceInCents > 0)
    .map((b) => ({
      participant: byId.get(b.participantId)!,
      remainingCents: b.netBalanceInCents,
    }))
    .sort((a, b) => compareMutableBalanceDesc(a, b));

  const transfers: DebtEdge[] = [];

  for (const debtor of debtors) {
    if (debtor.remainingCents === 0) {
      continue;
    }

    const exactCreditor = creditors.find((c) => c.remainingCents === debtor.remainingCents);
    if (!exactCreditor) {
      continue;
    }

    transfers.push(createEdge(debtor.participant, exactCreditor.participant, debtor.remainingCents));
    debtor.remainingCents = 0;
    exactCreditor.remainingCents = 0;
  }

  while (true) {
    const debtor = debtors
      .filter((d) => d.remainingCents > 0)
      .sort((a, b) => compareMutableBalanceDesc(a, b))[0];
    const creditor = creditors
      .filter((c) => c.remainingCents > 0)
      .sort((a, b) => compareMutableBalanceDesc(a, b))[0];

    if (!debtor || !creditor) {
      break;
    }

    const transferAmount = Math.min(debtor.remainingCents, creditor.remainingCents);
    transfers.push(createEdge(debtor.participant, creditor.participant, transferAmount));
    debtor.remainingCents -= transferAmount;
    creditor.remainingCents -= transferAmount;
  }

  return sortEdges(transfers);
}

function extractEdges(matrix: number[][], participants: readonly Participant[]): DebtEdge[] {
  const edges: DebtEdge[] = [];
  for (let i = 0; i < participants.length; i++) {
    for (let j = 0; j < participants.length; j++) {
      if (i !== j && matrix[i][j] > 0) {
        edges.push(createEdge(participants[i], participants[j], matrix[i][j]));
      }
    }
  }

  return sortEdges(edges);
}

function sortEdges(edges: DebtEdge[]): DebtEdge[] {
  return [...edges].sort((a, b) => {
    if (b.amountInCents !== a.amountInCents) {
      return b.amountInCents - a.amountInCents;
    }

    const fromCmp = a.fromParticipantName.localeCompare(b.fromParticipantName, undefined, {
      sensitivity: 'accent',
    });
    if (fromCmp !== 0) {
      return fromCmp;
    }

    return a.toParticipantName.localeCompare(b.toParticipantName, undefined, {
      sensitivity: 'accent',
    });
  });
}

function compareMutableBalanceDesc(a: MutableBalance, b: MutableBalance): number {
  if (b.remainingCents !== a.remainingCents) {
    return b.remainingCents - a.remainingCents;
  }

  return a.participant.name.localeCompare(b.participant.name, undefined, { sensitivity: 'accent' });
}

function createEdge(from: Participant, to: Participant, amountInCents: number): DebtEdge {
  return {
    fromParticipantId: from.id,
    fromParticipantName: from.name,
    toParticipantId: to.id,
    toParticipantName: to.name,
    amountInCents,
  };
}
