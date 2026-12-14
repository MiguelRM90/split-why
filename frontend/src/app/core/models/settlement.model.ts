export type SimplificationStepKind =
  | 'MutualOffset'
  | 'TransitiveElimination'
  | 'GreedyConsolidation';

export interface DebtEdge {
  readonly fromParticipantId: string;
  readonly fromParticipantName: string;
  readonly toParticipantId: string;
  readonly toParticipantName: string;
  readonly amountInCents: number;
}

export interface ParticipantBalance {
  readonly participantId: string;
  readonly participantName: string;
  readonly totalPaidInCents: number;
  readonly totalOwedInCents: number;
  readonly netBalanceInCents: number;
}

export interface SimplificationStep {
  readonly stepNumber: number;
  readonly kind: SimplificationStepKind;
  readonly title: string;
  readonly explanation: string;
  readonly amountInCents: number;
  readonly involvedParticipantIds: readonly string[];
  readonly removedDebts: readonly DebtEdge[];
  readonly resultingDebts: readonly DebtEdge[];
}

export interface SettlementPlan {
  readonly totalExpensesInCents: number;
  readonly expenseCount: number;
  readonly balances: readonly ParticipantBalance[];
  readonly initialDirectDebts: readonly DebtEdge[];
  readonly steps: readonly SimplificationStep[];
  readonly finalTransfers: readonly DebtEdge[];
  readonly transfersSavedCount: number;
}
