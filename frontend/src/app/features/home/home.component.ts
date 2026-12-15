import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PwaBadgeComponent } from 'pwa-ui-core/components';
import { PwaToastService } from 'pwa-ui-core/services';
import {
  CreateGroupPayload,
  GroupRepositoryService,
  PLAYGROUND_SCENARIOS,
  PlaygroundScenario,
  SeoService,
} from '../../core';
import {
  AppHeaderComponent,
  CentsCurrencyPipe,
  DebtFlowRowComponent,
  ExplanationTimelineComponent,
} from '../../shared';
import { CreateGroupModalComponent } from './components/create-group-modal/create-group-modal.component';

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    PwaBadgeComponent,
    AppHeaderComponent,
    DebtFlowRowComponent,
    CentsCurrencyPipe,
    ExplanationTimelineComponent,
    CreateGroupModalComponent,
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
  readonly createGroupError = signal<string | null>(null);

  constructor() {
    this.seoService.setPublicLandingMeta();
  }

  selectScenario(id: PlaygroundScenario['id']): void {
    this.selectedScenarioId.set(id);
  }

  openCreateModal(): void {
    this.createGroupError.set(null);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  async onCreateGroupSubmit(payload: CreateGroupPayload): Promise<void> {
    this.creatingGroup.set(true);
    this.createGroupError.set(null);
    try {
      const created = await this.repository.createGroup(payload);
      this.isCreateModalOpen.set(false);
      this.toastService.success('Group created', `${created.name} is ready.`);
      await this.router.navigate(['/g', created.publicSlug]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create group.';
      this.createGroupError.set(message);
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
