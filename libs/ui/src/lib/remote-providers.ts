import { EnvironmentProviders, Provider, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';

export function remoteProviders(): (EnvironmentProviders | Provider)[] {
  return [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptorsFromDi()),
    MessageService,
    providePrimeNG({
      theme: {
        preset: Aura,
        options: { darkModeSelector: '.dark', cssLayer: { name: 'primeng', order: 'theme, base, primeng' } },
      },
    }),
  ];
}
