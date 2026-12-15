import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { PwaBadgeComponent, PwaModalComponent } from 'pwa-ui-core/components';
import {
  CreateExpensePayload,
  ExpenseSplitMode,
  Participant,
  parseDecimalToCents,
} from '../../../../core';
import { CentsCurrencyPipe } from '../../../../shared';

export interface EqualSplitPreviewSummary {
  readonly participantCount: number;
  readonly approximateShareInCents: number;
  readonly hasRemainderCents: boolean;
}

@Component({
  selector: 'app-add-expense-modal',
  imports: [PwaModalComponent, PwaBadgeComponent, CentsCurrencyPipe],
  templateUrl: './add-expense-modal.component.html',
  styleUrl: './add-expense-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddExpenseModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly participants = input.required<readonly Participant[]>();
  readonly currency = input<string>('EUR');
  readonly submitting = input<boolean>(false);

  readonly closeModal = output<void>();
  readonly submitExpense = output<CreateExpensePayload>();

  readonly description = signal('');
  readonly amountText = signal('');
  readonly paidByParticipantId = signal('');
  readonly splitMode = signal<ExpenseSplitMode>('Equal');
  readonly selectedParticipantIds = signal<ReadonlySet<string>>(new Set());
  readonly exactInputs = signal<ReadonlyMap<string, string>>(new Map());
  readonly validationError = signal<string | null>(null);

  readonly parsedAmountCents = computed(() => parseDecimalToCents(this.amountText()));

  readonly equalSplitSummary = computed<EqualSplitPreviewSummary | null>(() => {
    const cents = this.parsedAmountCents();
    const count = this.selectedParticipantIds().size;
    if (!cents || cents <= 0 || count === 0) {
      return null;
    }

    return {
      participantCount: count,
      approximateShareInCents: Math.floor(cents / count),
      hasRemainderCents: cents % count !== 0,
    };
  });

  readonly exactTotalCents = computed(() => {
    let sum = 0;
    const map = this.exactInputs();
    for (const participant of this.participants()) {
      const raw = map.get(participant.id) ?? '';
      if (!raw.trim()) {
        continue;
      }
      const parsed = parseDecimalToCents(raw);
      if (parsed === null) {
        return null;
      }
      sum += parsed;
    }
    return sum;
  });

  readonly exactDifferenceCents = computed(() => {
    const total = this.parsedAmountCents();
    const exactSum = this.exactTotalCents();
    if (total === null || exactSum === null) {
      return null;
    }
    return total - exactSum;
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        untracked(() => this.resetForm());
      }
    });
  }

  onDescriptionInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.description.set(target.value);
    this.validationError.set(null);
  }

  onAmountInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.amountText.set(target.value);
    this.validationError.set(null);
  }

  onPayerChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.paidByParticipantId.set(target.value);
  }

  setSplitMode(mode: ExpenseSplitMode): void {
    this.splitMode.set(mode);
    this.validationError.set(null);
  }

  toggleParticipant(participantId: string): void {
    this.selectedParticipantIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(participantId)) {
        next.delete(participantId);
      } else {
        next.add(participantId);
      }
      return next;
    });
    this.validationError.set(null);
  }

  onExactInput(participantId: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    this.exactInputs.update((prev) => {
      const next = new Map(prev);
      next.set(participantId, target.value);
      return next;
    });
    this.validationError.set(null);
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    const cleanDescription = this.description().trim();
    if (!cleanDescription) {
      this.validationError.set('Please enter an expense description.');
      return;
    }

    const amountInCents = this.parsedAmountCents();
    if (amountInCents === null || amountInCents <= 0) {
      this.validationError.set('Enter a valid positive amount (e.g., 24.50).');
      return;
    }

    const payerId = this.paidByParticipantId();
    if (!payerId) {
      this.validationError.set('Select who paid for this expense.');
      return;
    }

    if (this.splitMode() === 'Equal') {
      const involvedIds = Array.from(this.selectedParticipantIds());
      if (involvedIds.length === 0) {
        this.validationError.set('Select at least one participant to split this expense.');
        return;
      }

      this.submitExpense.emit({
        description: cleanDescription,
        amountInCents,
        paidByParticipantId: payerId,
        splitMode: 'Equal',
        involvedParticipantIds: involvedIds,
      });
      return;
    }

    const exactSplits: { participantId: string; owedAmountInCents: number }[] = [];
    let exactSum = 0;
    const map = this.exactInputs();

    for (const participant of this.participants()) {
      const raw = (map.get(participant.id) ?? '').trim();
      if (!raw) {
        continue;
      }
      const cents = parseDecimalToCents(raw);
      if (cents === null) {
        this.validationError.set(`Invalid amount entered for ${participant.name}.`);
        return;
      }
      if (cents > 0) {
        exactSplits.push({ participantId: participant.id, owedAmountInCents: cents });
        exactSum += cents;
      }
    }

    if (exactSplits.length === 0 || exactSum !== amountInCents) {
      this.validationError.set('Exact participant amounts must add up to the total expense.');
      return;
    }

    this.submitExpense.emit({
      description: cleanDescription,
      amountInCents,
      paidByParticipantId: payerId,
      splitMode: 'Exact',
      exactSplits,
    });
  }

  private resetForm(): void {
    const list = this.participants();
    this.description.set('');
    this.amountText.set('');
    this.paidByParticipantId.set(list[0]?.id ?? '');
    this.splitMode.set('Equal');
    this.selectedParticipantIds.set(new Set(list.map((p) => p.id)));
    this.exactInputs.set(new Map(list.map((p) => [p.id, ''])));
    this.validationError.set(null);
  }
}
