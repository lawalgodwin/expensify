import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class RoleCreateDto {
  @IsNotEmpty()
  name: string;
  @IsOptional()
  description?: string;
  @IsOptional()
  isActive?: boolean;
  @IsArray()
  @ApiProperty({
    type: [String],
    example: [
      '9669480f-8313-4080-bf96-94efb9f5b8e3',
      '6b83a382-8eff-4b17-8d73-640912eb504b',
    ],
  })
  permissionIds: string[];
}

export class RoleUpdateDto extends PartialType(RoleCreateDto) {}

export class RoleQueryDto {
  @ApiProperty({
    type: String,
    example: 'villeto',
    enum: ['villeto', 'company'],
  })
  @IsOptional()
  type: 'villeto' | 'company';
}
