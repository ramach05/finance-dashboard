import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { AuthStore } from '@fd/api-client';

@Component({
  selector: 'fd-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, ToastModule],
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex items-center justify-center p-4">
      <form [formGroup]="form" (ngSubmit)="submit()" class="fd-panel w-full max-w-md p-6 flex flex-col gap-4" novalidate>
        <div>
          <h1 class="text-2xl font-semibold">Finance Dashboard</h1>
          <p class="text-sm opacity-70 mt-1">Вход в демо-кабинет. Тестовые доступы ниже.</p>
        </div>

        <label class="flex flex-col gap-1 text-sm">
          Email
          <input formControlName="email" type="email" pInputText autocomplete="username" data-testid="login-email" />
          @if (form.controls.email.invalid && form.controls.email.touched) {
            <span class="text-red-500 text-xs" data-testid="email-error">Укажите корректный email</span>
          }
        </label>

        <label class="flex flex-col gap-1 text-sm">
          Пароль
          <input formControlName="password" type="password" pInputText autocomplete="current-password" data-testid="login-password" />
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <span class="text-red-500 text-xs" data-testid="password-error">Минимум 8 символов</span>
          }
        </label>

        @if (auth.error()) {
          <p class="text-red-500 text-sm" data-testid="login-error">{{ auth.error() }}</p>
        }

        <p-button
          type="submit"
          label="Войти"
          [loading]="auth.status() === 'loading'"
          [disabled]="form.invalid"
          fluid
          styleClass="w-full"
        />

        <div class="text-xs opacity-70 leading-5">
          <p class="font-medium">Демо-доступы (пароль DemoPass123!):</p>
          <button type="button" class="underline" (click)="fill('finance@finance.local')">finance@finance.local</button> — полный доступ
          <br />
          <button type="button" class="underline" (click)="fill('viewer@finance.local')">viewer@finance.local</button> — только чтение
        </div>
      </form>
    </div>
  `,
})
export class LoginPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  protected readonly auth = inject(AuthStore);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected fill(email: string): void {
    this.form.patchValue({ email, password: 'DemoPass123!' });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    const ok = await this.auth.login(email, password);
    if (ok) {
      this.messages.add({ severity: 'success', summary: 'Вход выполнен', life: 2000 });
      await this.router.navigate(['/dashboard']);
    }
  }
}
