import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PreviewShellComponent } from '@fd/ui';

@Component({
  selector: 'fd-root',
  standalone: true,
  imports: [PreviewShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fd-preview-shell appName="Счета и операции" />`,
})
export class App {}
