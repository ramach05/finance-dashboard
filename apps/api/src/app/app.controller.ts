import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Проверка живости и доступности БД' })
  async health(): Promise<{ status: string; database: string }> {
    let database: 'up' | 'down';
    try {
      await this.prisma.$queryRaw(Prisma.sql`SELECT 1`);
      database = 'up';
    } catch {
      database = 'down';
    }
    return { status: 'ok', database };
  }
}
