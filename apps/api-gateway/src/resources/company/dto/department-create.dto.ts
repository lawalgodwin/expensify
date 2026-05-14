import { StatusEnum } from '@app/common/enums';
import { PartialType, ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class DepartmentCreateDto {
  @IsNotEmpty()
  @ApiProperty({ example: 'Human Resources' })
  departmentName: string;
  @IsOptional()
  @ApiProperty({ example: 'Handles all HR related tasks' })
  description?: string;
  @IsOptional()
  @ApiProperty({ example: 'HR001' })
  departmentCode?: string;
  @IsOptional()
  @ApiProperty({ example: StatusEnum.ACTIVE })
  isActive?: StatusEnum;
  @IsUUID()
  @IsOptional()
  departmentHeadId?: string;
  @IsUUID()
  @IsOptional()
  managerId?: string;
  @IsOptional()
  @ApiProperty({
    type: [String],
    example: [
      '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      'c0a5f39c-7c99-48f5-830b-82faedcf71d7',
    ],
  })
  membersIds?: string[];
}

export class DepartmentEditDto extends PartialType(DepartmentCreateDto) {}
