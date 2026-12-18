import type { Routes } from '@angular/router';

import { canDeactivateSupportPage } from './providers/can-deactivate-support.guard';
import { checkLoggedInGuard } from './providers/check-logged-in.guard';
import { checkTutorialGuard } from './providers/check-tutorial.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/tutorial',
    pathMatch: 'full',
  },
  {
    path: 'account',
    loadComponent: () => import('./pages/account/account').then((m) => m.AccountPage),
    canActivate: [checkLoggedInGuard],
  },
  {
    path: 'support',
    loadComponent: () => import('./pages/support/support').then((m) => m.SupportPage),
    canDeactivate: [canDeactivateSupportPage],
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
  },
  {
    path: 'signin',
    loadComponent: () => import('./pages/signin/signin').then((m) => m.SigninPage),
  },
  {
    path: 'signup',
    loadComponent: () => import('./pages/signup/signup').then((m) => m.SignupPage),
  },
  {
    path: 'app',
    loadChildren: () => import('./pages/tabs-page/routes').then((m) => m.TABS_ROUTES),
  },
  {
    path: 'tutorial',
    loadComponent: () => import('./pages/tutorial/tutorial').then((m) => m.TutorialPage),
    canMatch: [checkTutorialGuard],
  },
  // An unknown address opens the schedule instead of an empty page
  {
    path: '**',
    redirectTo: '/app/tabs/schedule',
  },
];
