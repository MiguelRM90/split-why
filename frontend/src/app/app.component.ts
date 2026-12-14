import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PwaToastContainerComponent } from 'pwa-ui-core/components';
import { ThemeService } from 'pwa-ui-core/services';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, PwaToastContainerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  // Eagerly instantiate ThemeService so root theme state stays synchronized.
  private readonly themeService = inject(ThemeService);
}
