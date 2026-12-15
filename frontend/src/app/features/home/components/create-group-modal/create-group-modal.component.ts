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
import { PwaModalComponent } from 'pwa-ui-core/components';
import {
  CreateGroupPayload,
  SUPPORTED_CURRENCIES,
  SupportedCurrency,
  isSupportedCurrency,
} from '../../../../core';

@Component({
  selector: 'app-create-group-modal',
  imports: [PwaModalComponent],
  templateUrl: './create-group-modal.component.html',
  styleUrl: './create-group-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateGroupModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly submitting = input<boolean>(false);
  readonly externalError = input<string | null>(null);

  readonly closeModal = output<void>();
  readonly submitGroup = output<CreateGroupPayload>();

  readonly currencies = SUPPORTED_CURRENCIES;
  readonly groupName = signal('');
  readonly currency = signal<SupportedCurrency>('EUR');
  readonly participantDraft = signal('');
  readonly participantNames = signal<readonly string[]>(['Ana', 'Luis', 'Marta']);
  readonly formError = signal<string | null>(null);

  readonly displayedError = computed(() => this.formError() ?? this.externalError());

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        untracked(() => this.resetForm());
      }
    });
  }

  onGroupNameInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.groupName.set(target.value);
    this.formError.set(null);
  }

  onCurrencyChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    if (isSupportedCurrency(target.value)) {
      this.currency.set(target.value);
    }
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
      (name) => name.toLowerCase() === candidate.toLowerCase()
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
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      this.addParticipantChip();
    }
  }

  removeParticipantChip(name: string): void {
    this.participantNames.update((list) => list.filter((item) => item !== name));
  }

  onSubmit(event: Event): void {
    event.preventDefault();

    const cleanName = this.groupName().trim();
    if (!cleanName) {
      this.formError.set('Please give your group a name.');
      return;
    }

    if (this.participantDraft().trim()) {
      this.addParticipantChip();
      if (this.formError() !== null) {
        return;
      }
    }

    if (this.participantNames().length < 2) {
      this.formError.set('Add at least two participants to split expenses.');
      return;
    }

    this.submitGroup.emit({
      name: cleanName,
      currency: this.currency(),
      participantNames: this.participantNames(),
    });
  }

  private resetForm(): void {
    this.groupName.set('');
    this.currency.set('EUR');
    this.participantDraft.set('');
    this.participantNames.set(['Ana', 'Luis', 'Marta']);
    this.formError.set(null);
  }
}
