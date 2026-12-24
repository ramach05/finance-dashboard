import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import Aura from '@primeuix/themes/aura';
import { fdPreset, remoteProviders } from '@fd/ui';
import { analyticsRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [...remoteProviders(fdPreset(Aura)), provideRouter(analyticsRoutes)],
};
