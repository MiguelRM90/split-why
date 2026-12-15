import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PwaBadgeComponent, PwaModalComponent } from 'pwa-ui-core/components';
import { Expense } from '../../../../core';
import { CentsCurrencyPipe } from '../../../../shared';

@Component({
  selector: 'app-expense-list',
  imports: [DatePipe, PwaBadgeComponent, PwaModalComponent, CentsCurrencyPipe],
  templateUrl: './expense-list.component.html',
  styleUrl: './expense-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseListComponent {
  readonly expenses = input.required<readonly Expense[]>();
  readonly currency = input<string>('EUR');
  readonly readOnly = input<boolean>(false);
  readonly deleteExpense = output<string>();

  readonly expandedExpenseIds = signal<ReadonlySet<string>>(new Set());
  readonly pendingDeleteExpense = signal<Expense | null>(null);

  toggleExpand(expenseId: string): void {
    this.expandedExpenseIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(expenseId)) {
        next.delete(expenseId);
      } else {
        next.add(expenseId);
      }
      return next;
    });
  }

  isExpanded(expenseId: string): boolean {
    return this.expandedExpenseIds().has(expenseId);
  }

  requestDelete(expense: Expense): void {
    if (this.readOnly()) {
      return;
    }
    this.pendingDeleteExpense.set(expense);
  }

  cancelDelete(): void {
    this.pendingDeleteExpense.set(null);
  }

  confirmDelete(): void {
    const target = this.pendingDeleteExpense();
    if (!target) {
      return;
    }
    this.deleteExpense.emit(target.id);
    this.pendingDeleteExpense.set(null);
  }
}
