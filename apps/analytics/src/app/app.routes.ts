import { Route } from '@angular/router';

export const analyticsRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'cashflow' },
  {
    path: 'cashflow',
    loadComponent: () => import('./pages/cashflow.page').then((m) => m.CashflowPage),
    title: 'Движение средств',
  },
  {
    path: 'categories',
    loadComponent: () => import('./pages/categories.page').then((m) => m.CategoriesPage),
    title: 'Структура трат',
  },
];
