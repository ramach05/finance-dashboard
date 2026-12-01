import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser, Roles } from '../auth/decorators/roles.decorator';
import { AuthUser } from '../auth/auth-user.interface';
import { AccountDto } from '../accounts/dto/account.dto';
import { TransactionDto } from './dto/transaction.dto';
import { CreateTransferDto, CreateTransactionDto, TransactionQueryDto } from './dto/transaction-query.dto';
import { Page, TransactionsService } from './transactions.service';

@ApiTags('transactions')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Get('transactions')
  @ApiOperation({ summary: 'Транзакции с серверной пагинацией, фильтрами и поиском' })
  list(@CurrentUser() user: AuthUser, @Query() query: TransactionQueryDto): Promise<Page<TransactionDto>> {
    return this.service.list(user.id, query);
  }

  @Post('transactions')
  @Roles(Role.FINANCE)
  @ApiOperation({ summary: 'Создание прихода или расхода' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTransactionDto): Promise<TransactionDto> {
    return this.service.create(user.id, dto);
  }

  @Post('transfers')
  @Roles(Role.FINANCE)
  @ApiOperation({ summary: 'Перевод между собственными счетами' })
  transfer(@CurrentUser() user: AuthUser, @Body() dto: CreateTransferDto): Promise<TransactionDto> {
    return this.service.transfer(user.id, dto);
  }

  @Get('accounts')
  @ApiOperation({ summary: 'Счета текущего пользователя' })
  @ApiOkResponse({ type: AccountDto, isArray: true })
  accounts(@CurrentUser() user: AuthUser): Promise<AccountDto[]> {
    return this.service.accountsOf(user.id);
  }
}
