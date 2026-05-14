import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

export class CategorySearchDto {
  @ApiPropertyOptional()
  @IsOptional()
  withPolicies?: boolean;
}
