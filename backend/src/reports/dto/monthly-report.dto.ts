import { IsInt, Min, Max, IsOptional, IsIn } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class MonthlyReportQueryDto {
  @ApiPropertyOptional({ description: 'Mês (1-12)', default: 1, maximum: 12, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional({ description: 'Ano', default: 2024, maximum: 2100, minimum: 2000 })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ enum: ['user', 'family', 'all'], default: 'all' })
  @IsOptional()
  @IsIn(['user', 'family', 'all'])
  scope?: 'user' | 'family' | 'all';
}
