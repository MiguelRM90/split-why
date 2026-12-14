import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PwaBadgeComponent, PwaKpiCardComponent } from 'pwa-ui-core/components';
import { PwaToastService } from 'pwa-ui-core/services';
import {
  CreateExpensePayload,
  GroupRepositoryService,
  SeoService,
  WhatsAppSummaryService,
} from '../../core';
import { AppHeaderComponent, CentsCurrencyPipe, DebtFlowRowComponent } from '../../shared';
import { AddExpenseModalComponent } from './components/add-expense-modal/add-expense-modal.component';
import { ExpenseListComponent } from './components/expense-list/expense-list.component';
import { ExplanationTimelineComponent } from './components/explanation-timeline/explanation-timeline.component';
import { ParticipantBalancesComponent } from './components/participant-balances/participant-balances.component';

type WorkspaceTab = 'settle' | 'expenses' | 'participants';

@Component({
  selector: 'app-group-workspace',
  standalone: true,
  imports: [
    RouterLink,
    PwaBadgeComponent,
    PwaKpiCardComponent,
    AppHeaderComponent,
    DebtFlowRowComponent,
    CentsCurrencyPipe,
    ExplanationTimelineComponent,
    ParticipantBalancesComponent,
    ExpenseListComponent,
    AddExpenseModalComponent,
  ],
  templateUrl: './group-workspace.component.html',
  styleUrl: './group-workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupWorkspaceComponent {
  readonly slug = input.required<string>();

  private readonly repository = inject(GroupRepositoryService);
  private readonly seoService = inject(SeoService);
  private readonly toastService = inject(PwaToastService);
  private readonly whatsAppSummary = inject(WhatsAppSummaryService);

  readonly group = this.repository.activeGroup;
  readonly loading = this.repository.loading;
  readonly loadError = this.repository.error;
  readonly syncMode = this.repository.syncMode;

  readonly activeTab = signal<WorkspaceTab>('settle');
  readonly isAddExpenseOpen = signal(false);
  readonly savingExpense = signal(false);
  readonly newParticipantName = signal('');
  readonly savingParticipant = signal(false);

  readonly referencedParticipantIds = computed(() => {
    const current = this.group();
    if (!current) {
      return new Set<string>();
    }
    const used = new Set<string>();
    for (const expense of current.expenses) {
      used.add(expense.paidByParticipantId);
      for (const split of expense.splits) {
        if (split.owedAmountInCents > 0) {
          used.add(split.participantId);
        }
      }
    }
    return used;
  });

  constructor() {
    effect(() => {
      const currentSlug = this.slug();
      this.seoService.setPrivateGroupMeta();
      void this.repository.loadGroup(currentSlug).then((loaded) => {
        if (loaded) {
          this.seoService.setPrivateGroupMeta(loaded.name);
        }
      });
    });
  }

  selectTab(tab: WorkspaceTab): void {
    this.activeTab.set(tab);
  }

  openAddExpense(): void {
    this.isAddExpenseOpen.set(true);
  }

  closeAddExpense(): void {
    this.isAddExpenseOpen.set(false);
  }

  async onCreateExpense(payload: CreateExpensePayload): Promise<void> {
    const current = this.group();
    if (!current) {
      return;
    }

    this.savingExpense.set(true);
    try {
      await this.repository.addExpense(current.publicSlug, payload);
      this.isAddExpenseOpen.set(false);
      this.toastService.success('Expense added', 'Balances and explanation steps updated.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save expense.';
      this.toastService.error('Could not save expense', message);
    } finally {
      this.savingExpense.set(false);
    }
  }

  async onDeleteExpense(expenseId: string): Promise<void> {
    const current = this.group();
    if (!current) {
      return;
    }

    try {
      await this.repository.deleteExpense(current.publicSlug, expenseId);
      this.toastService.info('Expense removed', 'Group settlement recalculated.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not delete expense.';
      this.toastService.error('Delete failed', message);
    }
  }

  onNewParticipantInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.newParticipantName.set(target.value);
  }

  async onAddParticipant(event: Event): Promise<void> {
    event.preventDefault();
    const current = this.group();
    const name = this.newParticipantName().trim();
    if (!current || !name) {
      return;
    }

    this.savingParticipant.set(true);
    try {
      await this.repository.addParticipant(current.publicSlug, name);
      this.newParticipantName.set('');
      this.toastService.success('Participant added', `${name} joined ${current.name}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not add participant.';
      this.toastService.error('Could not add participant', message);
    } finally {
      this.savingParticipant.set(false);
    }
  }

  async onRemoveParticipant(participantId: string, name: string): Promise<void> {
    const current = this.group();
    if (!current) {
      return;
    }

    try {
      await this.repository.removeParticipant(current.publicSlug, participantId);
      this.toastService.info('Participant removed', `${name} was removed from the group.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not remove participant.';
      this.toastService.error('Cannot remove participant', message);
    }
  }

  async copyGroupLink(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }
    const url = window.location.href;
    const copied = await this.writeToClipboard(url);
    if (copied) {
      this.toastService.success('Link copied', 'Share this private group URL with your friends.');
    } else {
      this.toastService.warning('Copy unavailable', 'Copy the URL directly from your address bar.');
    }
  }

  async copyWhatsAppSummary(): Promise<void> {
    const current = this.group();
    if (!current) {
      return;
    }
    const url = typeof window !== 'undefined' ? window.location.href : undefined;
    const text = this.whatsAppSummary.buildSummary(current, url);
    const copied = await this.writeToClipboard(text);
    if (copied) {
      this.toastService.success(
        'Summary copied',
        'Paste directly into WhatsApp, Telegram, or Slack.'
      );
    } else {
      this.toastService.warning('Copy unavailable', 'Clipboard access is blocked in this browser.');
    }
  }

  private async writeToClipboard(text: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}
