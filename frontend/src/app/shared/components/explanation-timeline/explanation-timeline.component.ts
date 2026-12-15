import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { PwaBadgeComponent, PwaBadgeVariant } from 'pwa-ui-core/components';
import { SettlementPlan, SimplificationStepKind } from '../../../core';
import { CentsCurrencyPipe } from '../../pipes/cents-currency.pipe';
import { DebtFlowRowComponent } from '../debt-flow-row/debt-flow-row.component';

@Component({
  selector: 'app-explanation-timeline',
  imports: [PwaBadgeComponent, DebtFlowRowComponent, CentsCurrencyPipe],
  templateUrl: './explanation-timeline.component.html',
  styleUrl: './explanation-timeline.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExplanationTimelineComponent {
  readonly settlement = input.required<SettlementPlan>();
  readonly currency = input<string>('EUR');
  readonly showInitialDebts = signal(true);

  toggleInitialDebts(): void {
    this.showInitialDebts.update((open) => !open);
  }

  getStepBadgeVariant(kind: SimplificationStepKind): PwaBadgeVariant {
    switch (kind) {
      case 'MutualOffset':
        return 'info';
      case 'TransitiveElimination':
        return 'success';
      case 'GreedyConsolidation':
        return 'warning';
    }
  }

  getStepKindLabel(kind: SimplificationStepKind): string {
    switch (kind) {
      case 'MutualOffset':
        return 'Mutual Offset';
      case 'TransitiveElimination':
        return 'Intermediary Removed';
      case 'GreedyConsolidation':
        return 'Net Consolidation';
    }
  }
}
