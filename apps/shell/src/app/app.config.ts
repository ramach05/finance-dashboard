import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withHashLocation,
} from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { fdPreset, RU_TRANSLATION, ThemeService } from '@fd/ui';
import { appRoutes } from './app.routes';
import { AppTitleStrategy } from './title.strategy';

/** Демо на GitHub Pages живет по хеш-адресам: путь не меняется, чанки грузятся из подкаталога */
const isDemoBuild =
  (globalThis as { __FINANCE_DEMO__?: boolean }).__FINANCE_DEMO__ === true;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      appRoutes,
      withComponentInputBinding(),
      ...(isDemoBuild ? [withHashLocation()] : []),
    ),
    { provide: TitleStrategy, useClass: AppTitleStrategy },
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    MessageService,
    providePrimeNG({
      translation: RU_TRANSLATION,
      theme: {
        preset: fdPreset(Aura),
        options: {
          darkModeSelector: '.dark',
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
    }),
  ],
};
