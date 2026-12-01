import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GoalsController } from './goals.controller';

@Module({
  imports: [AuthModule],
  controllers: [GoalsController],
})
export class GoalsModule {}
