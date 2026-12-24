import { Route } from '@angular/router';
import { AccountsPage } from './pages/accounts.page';
import { TransactionsPage } from './pages/transactions.page';

export const accountsRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'transactions' },
  { path: 'accounts', component: AccountsPage, title: 'Счета' },
  { path: 'transactions', component: TransactionsPage, title: 'Операции' },
];
