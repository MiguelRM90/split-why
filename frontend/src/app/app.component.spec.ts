import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ThemeService } from 'pwa-ui-core/services';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates the root application shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('synchronizes meta[name="color-scheme"] with ThemeService mode changes', () => {
    const doc = TestBed.inject(DOCUMENT);
    const meta = doc.createElement('meta');
    meta.setAttribute('name', 'color-scheme');
    meta.setAttribute('content', 'light dark');
    doc.head.appendChild(meta);

    try {
      const fixture = TestBed.createComponent(AppComponent);
      const themeService = TestBed.inject(ThemeService);

      themeService.setTheme('dark');
      fixture.detectChanges();
      expect(meta.getAttribute('content')).toBe('dark');

      themeService.setTheme('light');
      fixture.detectChanges();
      expect(meta.getAttribute('content')).toBe('light');

      themeService.setTheme('system');
      fixture.detectChanges();
      expect(meta.getAttribute('content')).toBe('light dark');
    } finally {
      meta.remove();
    }
  });
});
