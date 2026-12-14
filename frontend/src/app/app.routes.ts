import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home').then((m) => m.HomeComponent),
  },
  {
    path: 'g/:slug',
    loadComponent: () =>
      import('./features/group').then((m) => m.GroupWorkspaceComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
