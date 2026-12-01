import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Category, CategoryKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

export class CategoryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: CategoryKind })
  kind!: CategoryKind;

  @ApiProperty()
  color!: string;
}

@ApiTags('categories')
@Controller('categories')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Справочник категорий' })
  @ApiOkResponse({ type: CategoryDto, isArray: true })
  async list(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
  }
}
