import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class PageQueryDto {
  @ApiProperty({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiProperty({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @ApiProperty({ enum: ['occurredAt', 'amount'], default: 'occurredAt' })
  @IsOptional()
  @IsIn(['occurredAt', 'amount'])
  sortBy?: 'occurredAt' | 'amount';

  @ApiProperty({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortDir?: 'asc' | 'desc';
}

export class PageMetaDto {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;
}

export function buildPage<T>(items: T[], total: number, page: number, size: number): { items: T[]; meta: PageMetaDto } {
  return {
    items,
    meta: {
      page,
      pageSize: size,
      total,
      totalPages: Math.max(1, Math.ceil(total / size)),
    },
  };
}

export class AccountIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;
}
