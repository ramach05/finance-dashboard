import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/roles.decorator';
import { AuthUser } from '../auth/auth-user.interface';
import { PrismaService } from '../prisma/prisma.service';

export class SavingsGoalDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'Цель в копейках' })
  targetMinor!: number;

  @ApiProperty({ description: 'Накоплено в копейках' })
  savedMinor!: number;

  @ApiProperty()
  color!: string;

  @ApiProperty({ nullable: true })
  deadline!: string | null;
}

@ApiTags('goals')
@Controller('goals')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class GoalsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Цели накоплений' })
  @ApiOkResponse({ type: SavingsGoalDto, isArray: true })
  async list(@CurrentUser() user: AuthUser): Promise<SavingsGoalDto[]> {
    const goals = await this.prisma.savingsGoal.findMany({ where: { userId: user.id }, orderBy: { deadline: 'asc' } });
    return goals.map((g) => ({
      id: g.id,
      name: g.name,
      targetMinor: g.targetMinor,
      savedMinor: g.savedMinor,
      color: g.color,
      deadline: g.deadline ? g.deadline.toISOString() : null,
    }));
  }
}
