import { Route } from '@angular/router';
import { CashflowPage } from './pages/cashflow.page';
import { CategoriesPage } from './pages/categories.page';

export const analyticsRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'cashflow' },
  { path: 'cashflow', component: CashflowPage, title: 'Движение средств' },
  { path: 'categories', component: CategoriesPage, title: 'Структура трат' },
];
