import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

@Injectable({
  providedIn: 'root',
})
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  setPublicLandingMeta(): void {
    this.title.setTitle('SplitWhy — Split group expenses without a black box');
    this.meta.updateTag({ name: 'robots', content: 'index, follow' });
  }

  setPrivateGroupMeta(groupName?: string): void {
    const label = groupName ? `${groupName} · SplitWhy` : 'Group Settlement · SplitWhy';
    this.title.setTitle(label);
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }
}
