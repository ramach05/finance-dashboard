import { Type } from 'class-transformer';
import { ApiPropertyOptional, ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/roles.decorator';
import { AuthUser } from '../auth/auth-user.interface';
import { AnalyticsService, CashFlowPoint, CategorySlice, NetWorthPoint, OverviewResponse } from './analytics.service';

export class CashFlowQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 36, default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36)
  months?: number;
}

export class CategoryPeriodQueryDto {
  @ApiPropertyOptional({ description: 'ISO-дата начала, по умолчанию начало текущего месяца' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO-дата конца, по умолчанию текущий момент' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

@ApiTags('analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('cash-flow')
  @ApiOperation({ summary: 'Доходы и расходы по месяцам' })
  cashFlow(@CurrentUser() user: AuthUser, @Query() q: CashFlowQueryDto): Promise<CashFlowPoint[]> {
    return this.service.cashFlow(user.id, q.months ?? 12);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Расходы по категориям за период' })
  categories(@CurrentUser() user: AuthUser, @Query() q: CategoryPeriodQueryDto): Promise<CategorySlice[]> {
    const now = new Date();
    const from = q.from ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const to = q.to ?? now.toISOString();
    return this.service.categoriesByPeriod(user.id, from, to);
  }

  @Get('net-worth')
  @ApiOperation({ summary: 'Стоимость активов по месяцам' })
  netWorth(@CurrentUser() user: AuthUser, @Query() q: CashFlowQueryDto): Promise<NetWorthPoint[]> {
    return this.service.netWorth(user.id, q.months ?? 12);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Сводка для главного дашборда' })
  overview(@CurrentUser() user: AuthUser): Promise<OverviewResponse> {
    return this.service.overview(user.id);
  }
}
