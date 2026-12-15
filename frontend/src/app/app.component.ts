import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PwaToastContainerComponent } from 'pwa-ui-core/components';
import { ThemeService } from 'pwa-ui-core/services';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, PwaToastContainerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly themeService = inject(ThemeService);
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect(() => {
      const mode = this.themeService.mode();
      const meta = this.document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.setAttribute('content', mode === 'system' ? 'light dark' : mode);
      }
    });
  }
}
