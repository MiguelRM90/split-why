import type { SettlementPlan } from './settlement.model';

export type ExpenseSplitMode = 'Equal' | 'Exact';

export type SupportedCurrency = 'EUR' | 'USD' | 'GBP';

export const SUPPORTED_CURRENCIES: readonly SupportedCurrency[] = ['EUR', 'USD', 'GBP'];

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return SUPPORTED_CURRENCIES.some((currency) => currency === value);
}

export interface Participant {
  readonly id: string;
  readonly name: string;
}

export interface ExpenseSplit {
  readonly participantId: string;
  readonly participantName: string;
  readonly owedAmountInCents: number;
  readonly hasRemainderCent: boolean;
}

export interface Expense {
  readonly id: string;
  readonly description: string;
  readonly amountInCents: number;
  readonly paidByParticipantId: string;
  readonly paidByParticipantName: string;
  readonly date: string;
  readonly splitMode: ExpenseSplitMode;
  readonly splits: readonly ExpenseSplit[];
}

export interface GroupDetail {
  readonly id: string;
  readonly publicSlug: string;
  readonly name: string;
  readonly currency: string;
  readonly createdAt: string;
  readonly participants: readonly Participant[];
  readonly expenses: readonly Expense[];
  readonly settlement: SettlementPlan;
}

export interface RecentGroupSummary {
  readonly publicSlug: string;
  readonly name: string;
  readonly currency: string;
  readonly participantCount: number;
  readonly totalExpensesInCents: number;
  readonly updatedAt: string;
}

export interface CreateGroupPayload {
  readonly name: string;
  readonly currency: SupportedCurrency;
  readonly participantNames: readonly string[];
}

export interface ExactSplitPayload {
  readonly participantId: string;
  readonly owedAmountInCents: number;
}

export interface CreateExpensePayload {
  readonly description: string;
  readonly amountInCents: number;
  readonly paidByParticipantId: string;
  readonly splitMode: ExpenseSplitMode;
  readonly involvedParticipantIds?: readonly string[];
  readonly exactSplits?: readonly ExactSplitPayload[];
  readonly date?: string;
}
