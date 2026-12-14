import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DebtEdge } from '../../../core';
import { CentsCurrencyPipe } from '../../pipes/cents-currency.pipe';

@Component({
  selector: 'app-debt-flow-row',
  standalone: true,
  imports: [CentsCurrencyPipe],
  templateUrl: './debt-flow-row.component.html',
  styleUrl: './debt-flow-row.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DebtFlowRowComponent {
  readonly edge = input.required<DebtEdge>();
  readonly currency = input<string>('EUR');
  readonly variant = input<'default' | 'removed' | 'result'>('default');
}
