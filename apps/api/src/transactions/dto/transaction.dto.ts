import { ApiProperty } from '@nestjs/swagger';
import { AccountType, TransactionType } from '@prisma/client';

export class AccountRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: AccountType })
  type!: AccountType;
}

export class CategoryRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  color!: string;
}

export class TransactionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: TransactionType })
  type!: TransactionType;

  @ApiProperty({ description: 'Сумма в копейках, всегда положительная' })
  amountMinor!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ nullable: true })
  counterparty!: string | null;

  @ApiProperty()
  occurredAt!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty({ type: AccountRefDto })
  account!: AccountRefDto;

  @ApiProperty({ type: AccountRefDto, nullable: true })
  counterAccount!: AccountRefDto | null;

  @ApiProperty({ type: CategoryRefDto, nullable: true })
  category!: CategoryRefDto | null;
}
