import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AccountsModule } from '../accounts/accounts.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { GoalsModule } from '../goals/goals.module';
import { AppController } from './app.controller';

@Module({
  imports: [PrismaModule, AuthModule, AccountsModule, TransactionsModule, AnalyticsModule, GoalsModule],
  controllers: [AppController],
})
export class AppModule {}
