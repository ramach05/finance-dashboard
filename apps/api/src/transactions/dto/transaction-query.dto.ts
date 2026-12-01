import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Length, MaxLength, Min } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';

export class TransactionQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Поиск по описанию и контрагенту' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsIn([TransactionType.DEBIT, TransactionType.CREDIT, TransactionType.TRANSFER])
  type?: TransactionType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  accountId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ description: 'ISO-дата начала периода' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO-дата конца периода' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class CreateTransactionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiProperty({ format: 'uuid', description: 'Категория: EXPENSE для списания, INCOME для зачисления' })
  @IsUUID()
  categoryId!: string;

  @ApiProperty({ enum: [TransactionType.DEBIT, TransactionType.CREDIT] })
  @IsIn([TransactionType.DEBIT, TransactionType.CREDIT])
  type!: TransactionType;

  @ApiProperty({ minimum: 1, description: 'Сумма в копейках' })
  @Transform(({ value }) => (typeof value === 'number' ? value : Math.round(Number(value) * 100)))
  @IsInt()
  @Min(1)
  amountMinor!: number;

  @ApiProperty()
  @IsString()
  @Length(3, 140)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 140)
  counterparty?: string;

  @ApiPropertyOptional({ description: 'ISO-дата операции, по умолчанию текущая' })
  @IsOptional()
  @IsISO8601()
  occurredAt?: string;
}

export class CreateTransferDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fromAccountId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  toAccountId!: string;

  @ApiProperty({ minimum: 1, description: 'Сумма в копейках' })
  @Transform(({ value }) => (typeof value === 'number' ? value : Math.round(Number(value) * 100)))
  @IsInt()
  @Min(1)
  amountMinor!: number;

  @ApiProperty()
  @IsString()
  @Length(3, 140)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  occurredAt?: string;
}
