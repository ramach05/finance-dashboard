import { ChangeDetectionStrategy, Component, computed, effect, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import type { CreateTransactionInput } from '@fd/domain-models';
import { parseAmountToMinor } from '@fd/utils';
import { TransactionsStore } from './transactions.store';

@Component({
  selector: 'fd-transaction-form',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, InputNumberModule, SelectModule, TextareaModule, DatePickerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3" data-testid="transaction-form">
      <label class="flex flex-col gap-1 text-sm">
        Тип
        <p-select
          formControlName="type"
          [options]="typeOptions"
          optionLabel="label"
          optionValue="value"
          data-testid="form-type"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Счет
        <p-select formControlName="accountId" [options]="store.accounts()" optionLabel="name" optionValue="id" data-testid="form-account" />
        @if (form.controls.accountId.invalid && form.controls.accountId.touched) {
          <span class="text-red-500 text-xs">Выберите счет</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Категория
        <p-select
          formControlName="categoryId"
          [options]="categoryOptions()"
          optionLabel="name"
          optionValue="id"
          data-testid="form-category"
        />
        @if (form.controls.categoryId.invalid && form.controls.categoryId.touched) {
          <span class="text-red-500 text-xs">Выберите категорию</span>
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
          data-testid="form-amount"
        />
        @if (form.controls.amount.invalid && form.controls.amount.touched) {
          <span class="text-red-500 text-xs">Укажите сумму больше нуля</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Описание
        <textarea formControlName="description" pTextarea rows="2" maxlength="200" data-testid="form-description"></textarea>
        @if (form.controls.description.invalid && form.controls.description.touched) {
          <span class="text-red-500 text-xs">Минимум 3 символа</span>
        }
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Контрагент (необязательно)
        <input formControlName="counterparty" pInputText maxlength="120" data-testid="form-counterparty" />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Дата
        <p-datepicker formControlName="occurredAt" dateFormat="dd.mm.yy" [showIcon]="true" data-testid="form-date" />
      </label>

      @if (store.error()) {
        <p class="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" role="alert">
          {{ store.error() }}
        </p>
      }

      <footer class="flex justify-end gap-2 pt-1">
        <p-button label="Отмена" severity="secondary" text type="button" (onClick)="dismissed.emit()" />
        <p-button label="Сохранить" type="submit" [loading]="store.mutating()" [disabled]="form.invalid" data-testid="form-submit" />
      </footer>
    </form>
  `,
})
export class TransactionFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(TransactionsStore);

  readonly saved = output<void>();
  readonly dismissed = output<void>();

  protected readonly typeOptions: { value: 'DEBIT' | 'CREDIT'; label: string }[] = [
    { value: 'DEBIT', label: 'Расход' },
    { value: 'CREDIT', label: 'Доход' },
  ];

  protected readonly form = this.fb.group({
    type: this.fb.control<'DEBIT' | 'CREDIT'>('DEBIT', [Validators.required]),
    accountId: ['', [Validators.required]],
    categoryId: ['', [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    counterparty: [''],
    occurredAt: [new Date(), [Validators.required]],
  });

  private readonly typeValue = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });

  protected readonly categoryOptions = computed(() =>
    this.typeValue() === 'CREDIT' ? this.store.incomeCategories() : this.store.expenseCategories(),
  );

  constructor() {
    effect(() => {
      const options = this.categoryOptions();
      const selected = this.form.controls.categoryId.value;
      if (selected && !options.some((option) => option.id === selected)) {
        this.form.controls.categoryId.setValue('');
      }
    });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const amountMinor = parseAmountToMinor(value.amount ?? 0);
    if (amountMinor === null || amountMinor <= 0) {
      this.form.controls.amount.setErrors({ min: true });
      return;
    }
    const occurredAt = value.occurredAt instanceof Date ? value.occurredAt.toISOString() : undefined;
    const input: CreateTransactionInput = {
      accountId: value.accountId,
      categoryId: value.categoryId,
      type: value.type,
      amountMinor,
      description: value.description.trim(),
      counterparty: value.counterparty.trim() || undefined,
      occurredAt,
    };
    if (await this.store.createTransaction(input)) {
      this.saved.emit();
    }
  }
}
