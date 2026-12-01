import { Route } from '@angular/router';

export const accountsRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'transactions' },
  {
    path: 'accounts',
    loadComponent: () => import('./pages/accounts.page').then((m) => m.AccountsPage),
    title: 'Счета',
  },
  {
    path: 'transactions',
    loadComponent: () => import('./pages/transactions.page').then((m) => m.TransactionsPage),
    title: 'Операции',
  },
];
