import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import type { CreateTransferInput } from '@fd/domain-models';
import { parseAmountToMinor } from '@fd/utils';
import { TransactionsStore } from './transactions.store';

@Component({
  selector: 'fd-transfer-form',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, InputNumberModule, SelectModule, TextareaModule, DatePickerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3" data-testid="transfer-form">
      <label class="flex flex-col gap-1 text-sm">
        Со счета
        <p-select formControlName="fromAccountId" [options]="store.accounts()" optionLabel="name" optionValue="id" data-testid="transfer-from" />
        @if (form.controls.fromAccountId.invalid && form.controls.fromAccountId.touched) {
          <span class="text-xs text-rose-600 dark:text-rose-400">Выберите счет</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        На счет
        <p-select formControlName="toAccountId" [options]="store.accounts()" optionLabel="name" optionValue="id" data-testid="transfer-to" />
        @if (form.controls.toAccountId.invalid && form.controls.toAccountId.touched) {
          <span class="text-xs text-rose-600 dark:text-rose-400">Выберите счет</span>
        }
        @if (sameAccounts() && form.controls.toAccountId.touched) {
          <span class="text-xs text-rose-600 dark:text-rose-400">Счета должны различаться</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Сумма
        <p-inputnumber
          formControlName="amount"
          mode="decimal"
          [minFractionDigits]="2"
          [maxFractionDigits]="2"
          [min]="0.01"
          [max]="99999999"
          locale="ru-RU"
          data-testid="transfer-amount"
        />
        @if (form.controls.amount.invalid && form.controls.amount.touched) {
          <span class="text-red-500 text-xs">Укажите сумму больше нуля</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Описание
        <textarea formControlName="description" pTextarea rows="2" maxlength="200" data-testid="transfer-description"></textarea>
        @if (form.controls.description.invalid && form.controls.description.touched) {
          <span class="text-red-500 text-xs">Минимум 3 символа</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Дата
        <p-datepicker formControlName="occurredAt" dateFormat="dd.mm.yy" [showIcon]="true" data-testid="transfer-date" />
      </label>

      @if (store.error()) {
        <p class="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" role="alert">
          {{ store.error() }}
        </p>
      }

      <footer class="flex justify-end gap-2 pt-1">
        <p-button label="Отмена" severity="secondary" text type="button" (onClick)="dismissed.emit()" />
        <p-button label="Перевести" type="submit" [loading]="store.mutating()" [disabled]="form.invalid || sameAccounts()" data-testid="transfer-submit" />
      </footer>
    </form>
  `,
})
export class TransferFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(TransactionsStore);

  readonly saved = output<void>();
  readonly dismissed = output<void>();

  protected readonly form = this.fb.group({
    fromAccountId: ['', [Validators.required]],
    toAccountId: ['', [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    occurredAt: [new Date(), [Validators.required]],
  });

  protected sameAccounts(): boolean {
    const { fromAccountId, toAccountId } = this.form.getRawValue();
    return Boolean(fromAccountId) && fromAccountId === toAccountId;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.sameAccounts()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const amountMinor = parseAmountToMinor(value.amount ?? 0);
    if (amountMinor === null || amountMinor <= 0) {
      this.form.controls.amount.setErrors({ min: true });
      return;
    }
    const input: CreateTransferInput = {
      fromAccountId: value.fromAccountId,
      toAccountId: value.toAccountId,
      amountMinor,
      description: value.description.trim(),
      occurredAt: value.occurredAt instanceof Date ? value.occurredAt.toISOString() : undefined,
    };
    if (await this.store.createTransfer(input)) {
      this.saved.emit();
    }
  }
}
