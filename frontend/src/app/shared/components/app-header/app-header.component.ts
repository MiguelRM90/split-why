import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PwaBadgeComponent, PwaHeaderComponent } from 'pwa-ui-core/components';
import { ThemeService } from 'pwa-ui-core/services';
import { SyncMode } from '../../../core';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, PwaHeaderComponent, PwaBadgeComponent],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  readonly themeService = inject(ThemeService);
  readonly syncMode = input<SyncMode>('api');
  readonly showSyncBadge = input<boolean>(false);

  onToggleTheme(): void {
    this.themeService.toggleTheme();
  }
}
