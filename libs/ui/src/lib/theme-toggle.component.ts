import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { ThemeService } from './theme.service';

@Component({
  selector: 'fd-theme-toggle',
  standalone: true,
  imports: [ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-button
      [icon]="theme.theme() === 'dark' ? 'pi pi-sun' : 'pi pi-moon'"
      [label]="undefined"
      severity="secondary"
      text
      rounded
      (onClick)="theme.toggle()"
    />
  `,
})
export class ThemeToggleComponent {
  protected readonly theme = inject(ThemeService);
}
