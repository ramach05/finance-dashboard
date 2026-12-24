import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { StatCardComponent } from './stat-card.component';
import { ThemeService } from './theme.service';

describe('StatCardComponent', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders label, value and hint', async () => {
    const fixture = await TestBed.createComponent(StatCardComponent);
    fixture.componentRef.setInput('label', 'Баланс');
    fixture.componentRef.setInput('value', '1 000,00 ₽');
    fixture.componentRef.setInput('hint', 'за месяц');
    fixture.componentRef.setInput('tone', 'positive');
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Баланс');
    expect(text).toContain('1 000,00 ₽');
    expect(text).toContain('за месяц');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.fd-stat-card .text-emerald-600'),
    ).not.toBeNull();
  });
});

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('toggles the html class', () => {
    const service = new ThemeService();
    service.set('light');
    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    service.toggle();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('persists the choice', () => {
    const service = new ThemeService();
    service.set('dark');
    expect(localStorage.getItem('fd.theme')).toBe('dark');
    const restored = new ThemeService();
    expect(restored.theme()).toBe('dark');
  });
});
