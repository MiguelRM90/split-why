import { ExpenseSplit, Participant } from '../models/group.model';

export function calculateEqualSplits(
  amountInCents: number,
  paidByParticipantId: string,
  involvedParticipants: readonly Participant[]
): ExpenseSplit[] {
  if (!Number.isSafeInteger(amountInCents) || amountInCents <= 0) {
    throw new Error('Expense amount must be a positive integer number of cents.');
  }

  const uniqueMap = new Map<string, Participant>();
  for (const participant of involvedParticipants) {
    if (!uniqueMap.has(participant.id)) {
      uniqueMap.set(participant.id, participant);
    }
  }

  const distinct = Array.from(uniqueMap.values());
  if (distinct.length === 0) {
    throw new Error('At least one participant must be included in an expense split.');
  }

  // Deterministic remainder assignment: payer absorbs remainder first (if included),
  // followed by remaining participants sorted case-insensitively by name, then by id.
  const ordered = distinct.sort((a, b) => {
    const aIsPayer = a.id === paidByParticipantId ? 0 : 1;
    const bIsPayer = b.id === paidByParticipantId ? 0 : 1;
    if (aIsPayer !== bIsPayer) {
      return aIsPayer - bIsPayer;
    }

    const nameCompare = a.name.localeCompare(b.name, undefined, { sensitivity: 'accent' });
    if (nameCompare !== 0) {
      return nameCompare;
    }

    return a.id.localeCompare(b.id);
  });

  const count = ordered.length;
  const baseShare = Math.floor(amountInCents / count);
  const remainder = amountInCents % count;

  return ordered.map((participant, index) => {
    const hasRemainderCent = index < remainder;
    return {
      participantId: participant.id,
      participantName: participant.name,
      owedAmountInCents: baseShare + (hasRemainderCent ? 1 : 0),
      hasRemainderCent,
    };
  });
}

export function createValidatedExactSplits(
  amountInCents: number,
  participantsById: ReadonlyMap<string, Participant>,
  exactAmountsByParticipantId: ReadonlyMap<string, number>
): ExpenseSplit[] {
  if (!Number.isSafeInteger(amountInCents) || amountInCents <= 0) {
    throw new Error('Expense amount must be a positive integer number of cents.');
  }

  if (exactAmountsByParticipantId.size === 0) {
    throw new Error('Exact splits require at least one participant entry.');
  }

  let sum = 0;
  let hasPositiveEntry = false;
  const splits: ExpenseSplit[] = [];

  for (const [participantId, owedCents] of exactAmountsByParticipantId.entries()) {
    if (!Number.isSafeInteger(owedCents) || owedCents < 0) {
      throw new Error('Split amounts must be non-negative integer cents.');
    }

    const participant = participantsById.get(participantId);
    if (!participant) {
      throw new Error('Split participant does not belong to this group.');
    }

    if (owedCents > 0) {
      hasPositiveEntry = true;
    }

    sum += owedCents;
    splits.push({
      participantId,
      participantName: participant.name,
      owedAmountInCents: owedCents,
      hasRemainderCent: false,
    });
  }

  if (!hasPositiveEntry) {
    throw new Error('At least one split must be greater than zero.');
  }

  if (sum !== amountInCents) {
    throw new Error(
      `Exact split sum (${sum} cents) must match total expense amount (${amountInCents} cents).`
    );
  }

  return splits;
}
