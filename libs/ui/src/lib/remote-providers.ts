import { EnvironmentProviders, Provider, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { RU_TRANSLATION, type FdPreset } from './primeng-config';

export function remoteProviders(preset: FdPreset): (EnvironmentProviders | Provider)[] {
  return [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptorsFromDi()),
    MessageService,
    providePrimeNG({
      translation: RU_TRANSLATION,
      theme: {
        preset,
        options: { darkModeSelector: '.dark', cssLayer: { name: 'primeng', order: 'theme, base, primeng' } },
      },
    }),
  ];
}
