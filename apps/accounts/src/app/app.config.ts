import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { remoteProviders } from '@fd/ui';
import { accountsRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [...remoteProviders(), provideRouter(accountsRoutes)],
};
