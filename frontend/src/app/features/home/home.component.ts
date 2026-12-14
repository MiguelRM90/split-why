import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PwaBadgeComponent, PwaModalComponent } from 'pwa-ui-core/components';
import { PwaToastService } from 'pwa-ui-core/services';
import {
  GroupRepositoryService,
  PLAYGROUND_SCENARIOS,
  PlaygroundScenario,
  SeoService,
  SupportedCurrency,
} from '../../core';
import { AppHeaderComponent, CentsCurrencyPipe, DebtFlowRowComponent } from '../../shared';
import { ExplanationTimelineComponent } from '../group/components/explanation-timeline/explanation-timeline.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    PwaBadgeComponent,
    PwaModalComponent,
    AppHeaderComponent,
    DebtFlowRowComponent,
    CentsCurrencyPipe,
    ExplanationTimelineComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly repository = inject(GroupRepositoryService);
  private readonly seoService = inject(SeoService);
  private readonly toastService = inject(PwaToastService);
  private readonly router = inject(Router);

  readonly scenarios = PLAYGROUND_SCENARIOS;
  readonly selectedScenarioId = signal<PlaygroundScenario['id']>('lisbon');
  readonly activeScenario = computed(
    () =>
      this.scenarios.find((s) => s.id === this.selectedScenarioId()) ?? this.scenarios[0]
  );

  readonly recentGroups = this.repository.recentGroups;
  readonly isCreateModalOpen = signal(false);
  readonly creatingGroup = signal(false);
  readonly creatingSample = signal(false);

  readonly groupName = signal('');
  readonly currency = signal<SupportedCurrency>('EUR');
  readonly participantDraft = signal('');
  readonly participantNames = signal<readonly string[]>(['Ana', 'Luis', 'Marta']);
  readonly formError = signal<string | null>(null);

  constructor() {
    this.seoService.setPublicLandingMeta();
  }

  selectScenario(id: PlaygroundScenario['id']): void {
    this.selectedScenarioId.set(id);
  }

  openCreateModal(): void {
    this.groupName.set('');
    this.currency.set('EUR');
    this.participantDraft.set('');
    this.participantNames.set(['Ana', 'Luis', 'Marta']);
    this.formError.set(null);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onGroupNameInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.groupName.set(target.value);
    this.formError.set(null);
  }

  onCurrencyChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.currency.set(target.value as SupportedCurrency);
  }

  onParticipantDraftInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.participantDraft.set(target.value);
    this.formError.set(null);
  }

  addParticipantChip(): void {
    const candidate = this.participantDraft().trim();
    if (!candidate) {
      return;
    }

    const exists = this.participantNames().some(
      (n) => n.toLowerCase() === candidate.toLowerCase()
    );
    if (exists) {
      this.formError.set(`'${candidate}' is already in the list.`);
      return;
    }

    this.participantNames.update((list) => [...list, candidate]);
    this.participantDraft.set('');
    this.formError.set(null);
  }

  onDraftKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.addParticipantChip();
    }
  }

  removeParticipantChip(name: string): void {
    this.participantNames.update((list) => list.filter((n) => n !== name));
  }

  async onCreateGroupSubmit(event: Event): Promise<void> {
    event.preventDefault();

    const cleanName = this.groupName().trim();
    if (!cleanName) {
      this.formError.set('Please give your group a name.');
      return;
    }

    if (this.participantDraft().trim()) {
      this.addParticipantChip();
    }

    if (this.participantNames().length < 2) {
      this.formError.set('Add at least two participants to split expenses.');
      return;
    }

    this.creatingGroup.set(true);
    try {
      const created = await this.repository.createGroup({
        name: cleanName,
        currency: this.currency(),
        participantNames: this.participantNames(),
      });
      this.isCreateModalOpen.set(false);
      this.toastService.success('Group created', `${created.name} is ready.`);
      await this.router.navigate(['/g', created.publicSlug]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create group.';
      this.formError.set(message);
    } finally {
      this.creatingGroup.set(false);
    }
  }

  async launchSampleTrip(): Promise<void> {
    this.creatingSample.set(true);
    try {
      const sample = await this.repository.createSampleGroup();
      this.toastService.success('Sample trip ready', 'Try adding or editing expenses.');
      await this.router.navigate(['/g', sample.publicSlug]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create sample group.';
      this.toastService.error('Could not launch sample', message);
    } finally {
      this.creatingSample.set(false);
    }
  }
}
