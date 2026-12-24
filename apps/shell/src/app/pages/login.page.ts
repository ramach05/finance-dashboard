import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { AuthStore } from '@fd/api-client';
import { ThemeToggleComponent } from '@fd/ui';

const DEMO_PASSWORD = 'DemoPass123!';

@Component({
  selector: 'fd-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="mx-auto min-h-dvh w-full max-w-[1920px] lg:grid lg:grid-cols-[1.1fr_1fr] min-[1920px]:border-x min-[1920px]:border-surface-200/70 dark:min-[1920px]:border-surface-800/70"
    >
      <aside
        class="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 p-10 text-white lg:flex lg:flex-col lg:justify-between"
      >
        <div class="absolute -right-24 -top-24 size-80 rounded-full bg-white/10 blur-2xl" aria-hidden="true"></div>
        <div class="absolute -bottom-32 -left-16 size-96 rounded-full bg-black/10 blur-2xl" aria-hidden="true"></div>

        <a routerLink="/login" class="relative flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-xl bg-white/15 backdrop-blur">
            <i class="pi pi-chart-pie" aria-hidden="true"></i>
          </span>
          <span>
            <span class="block text-lg font-semibold leading-tight">Finance</span>
            <span class="block text-xs uppercase tracking-widest text-white/60">dashboard</span>
          </span>
        </a>

        <div class="relative max-w-md">
          <h2 class="text-3xl font-semibold leading-tight">
            Счета, движение средств и цели в одном кабинете
          </h2>
          <p class="mt-3 text-sm text-white/70">
            Демонстрационный кабинет на Angular с микрофронтендами и API на NestJS.
          </p>
          <ul class="mt-8 flex flex-col gap-3 text-sm">
            <li class="flex items-center gap-3">
              <i class="pi pi-check-circle text-white/70" aria-hidden="true"></i>
              Балансы счетов и переводы между ними
            </li>
            <li class="flex items-center gap-3">
              <i class="pi pi-check-circle text-white/70" aria-hidden="true"></i>
              Аналитика доходов и расходов по месяцам
            </li>
            <li class="flex items-center gap-3">
              <i class="pi pi-check-circle text-white/70" aria-hidden="true"></i>
              Роли: финансист и наблюдатель
            </li>
          </ul>
        </div>

        <p class="relative text-xs text-white/50">
          Angular 22 · Native Federation · NestJS · Prisma
        </p>
      </aside>

      <main class="flex min-h-dvh flex-col p-4 sm:p-8">
        <div class="flex justify-end">
          <fd-theme-toggle />
        </div>

        <div class="flex flex-1 items-center justify-center py-8">
          <div class="w-full max-w-md">
            <div class="mb-6 flex items-center gap-2.5 lg:hidden">
              <span class="grid size-9 place-items-center rounded-xl bg-brand text-white">
                <i class="pi pi-chart-pie text-sm" aria-hidden="true"></i>
              </span>
              <span class="font-semibold tracking-tight">Finance Dashboard</span>
            </div>

            <div class="fd-panel p-6 sm:p-8">
              <h1 class="text-2xl font-semibold tracking-tight">Вход в кабинет</h1>
              <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Демо-данные живут в памяти вкладки, пароль общий для обоих доступов.
              </p>

              <form
                [formGroup]="form"
                (ngSubmit)="submit()"
                class="mt-6 flex flex-col gap-4"
                novalidate
              >
                <label class="flex flex-col gap-1.5 text-sm font-medium">
                  Email
                  <input
                    formControlName="email"
                    type="email"
                    autocomplete="username"
                    pInputText
                    class="w-full"
                    data-testid="login-email"
                  />
                  @if (form.controls.email.invalid && form.controls.email.touched) {
                    <span class="text-xs font-normal text-rose-600 dark:text-rose-400" data-testid="email-error">
                      Укажите корректный email
                    </span>
                  }
                </label>

                <label class="flex flex-col gap-1.5 text-sm font-medium">
                  Пароль
                  <input
                    formControlName="password"
                    type="password"
                    autocomplete="current-password"
                    pInputText
                    class="w-full"
                    data-testid="login-password"
                  />
                  @if (form.controls.password.invalid && form.controls.password.touched) {
                    <span class="text-xs font-normal text-rose-600 dark:text-rose-400" data-testid="password-error">
                      Минимум 8 символов
                    </span>
                  }
                </label>

                @if (auth.error()) {
                  <p
                    class="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                    role="alert"
                    data-testid="login-error"
                  >
                    {{ auth.error() }}
                  </p>
                }

                <p-button
                  type="submit"
                  label="Войти"
                  [loading]="auth.status() === 'loading'"
                  [disabled]="form.invalid"
                  styleClass="w-full"
                  data-testid="login-submit"
                />
              </form>

              <div class="mt-6 border-t border-surface-200 pt-5 dark:border-surface-800">
                <p class="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Демо-доступы
                </p>
                <div class="mt-3 grid gap-2 sm:grid-cols-2">
                  <p-button
                    label="Финансист"
                    icon="pi pi-briefcase"
                    severity="secondary"
                    outlined
                    styleClass="w-full"
                    data-testid="demo-finance"
                    (onClick)="loginAs('finance@finance.local')"
                  />
                  <p-button
                    label="Наблюдатель"
                    icon="pi pi-eye"
                    severity="secondary"
                    outlined
                    styleClass="w-full"
                    data-testid="demo-viewer"
                    (onClick)="loginAs('viewer@finance.local')"
                  />
                </div>
                <p class="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Пароль демо-доступа: {{ demoPassword }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class LoginPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  protected readonly auth = inject(AuthStore);
  protected readonly demoPassword = DEMO_PASSWORD;

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected async loginAs(email: string): Promise<void> {
    this.form.setValue({ email, password: DEMO_PASSWORD });
    await this.submit();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    const ok = await this.auth.login(email, password);
    if (ok) {
      await this.router.navigate(['/dashboard']);
      this.messages.add({
        severity: 'success',
        summary: 'Вход выполнен',
        detail: 'Добро пожаловать в Finance Dashboard',
        life: 2500,
      });
    }
  }
}
