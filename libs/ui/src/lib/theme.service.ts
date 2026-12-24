import { Injectable, signal } from '@angular/core';

export type ThemeName = 'light' | 'dark';

const THEME_KEY = 'fd.theme';

function storedTheme(): ThemeName | null {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

function systemTheme(): ThemeName {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/** Тема хранится явным выбором, а без него следует системной настройке. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<ThemeName>(storedTheme() ?? systemTheme());

  private followsSystem = storedTheme() === null;

  constructor() {
    this.apply(this.theme());
    if (typeof matchMedia !== 'undefined') {
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
        if (this.followsSystem) {
          this.theme.set(event.matches ? 'dark' : 'light');
          this.apply(this.theme());
        }
      });
    }
  }

  toggle(): void {
    this.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  set(theme: ThemeName): void {
    this.followsSystem = false;
    this.theme.set(theme);
    this.apply(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* storage unavailable */
    }
  }

  private apply(theme: ThemeName): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset['theme'] = theme;
  }
}
