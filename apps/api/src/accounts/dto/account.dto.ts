import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '@prisma/client';

export class AccountDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: AccountType })
  type!: AccountType;

  @ApiProperty({ example: 'RUB' })
  currency!: string;

  @ApiProperty({ description: 'Баланс в копейках' })
  balanceMinor!: number;

  @ApiProperty()
  createdAt!: string;
}
