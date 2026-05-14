import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsBoolean, IsEmail, IsString } from 'class-validator';

export class UserQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by users who have been invited',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) {
      return true;
    } else if (value === 'false' || value === false) {
      return false;
    } else {
      return undefined;
    }
  })
  invited?: boolean | undefined;

  // @ApiPropertyOptional({ description: 'Filter by email' })
  // @IsOptional()
  // @IsEmail()
  // email?: string;

  // @ApiPropertyOptional({ description: 'Filter by name' })
  // @IsOptional()
  // @IsString()
  // name?: string;
}
