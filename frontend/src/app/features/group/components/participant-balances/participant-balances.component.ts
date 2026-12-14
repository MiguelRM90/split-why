import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ParticipantBalance } from '../../../../core';
import { CentsCurrencyPipe } from '../../../../shared';

@Component({
  selector: 'app-participant-balances',
  standalone: true,
  imports: [CentsCurrencyPipe],
  templateUrl: './participant-balances.component.html',
  styleUrl: './participant-balances.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantBalancesComponent {
  readonly balances = input.required<readonly ParticipantBalance[]>();
  readonly currency = input<string>('EUR');
}
