import { Route } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { anonGuard, authGuard } from './auth.guard';
import { ShellLayoutComponent } from './layout/shell-layout.component';

export const appRoutes: Route[] = [
  {
    path: 'login',
    canActivate: [anonGuard],
    loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage),
    title: 'Вход',
  },
  {
    path: '',
    canActivate: [authGuard],
    component: ShellLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard.page').then((m) => m.DashboardPage),
        title: 'Обзор',
      },
      {
        path: 'goals',
        loadComponent: () => import('./pages/goals.page').then((m) => m.GoalsPage),
        title: 'Цели',
      },
      {
        path: 'markets',
        loadComponent: () => import('@fd/market').then((m) => m.MarketPage),
        title: 'Валюты',
      },
      {
        path: 'analytics',
        loadChildren: () =>
          loadRemoteModule('analytics', './ROUTES').then((m) => m.routes),
      },
      {
        path: 'accounts',
        loadChildren: () =>
          loadRemoteModule('accounts', './ROUTES').then((m) => m.routes),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
