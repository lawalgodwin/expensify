import { ReportStatusEnum } from '@app/common/enums';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBase64,
  IsDate,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CreateExpenseDto {
  @ApiProperty({
    description: 'Create expense receipt',
    type: 'string',
    format: 'binary',
  })
  @IsOptional()
  image?: any;
}

export class ManualExpenseCreateDto {
  @ApiProperty({ example: 'Taxi to Airport', default: 'Taxi to Airport' })
  @IsString()
  @IsOptional()
  title!: string;

  @ApiPropertyOptional({ example: 'Villeto', default: 'Villeto' })
  @IsOptional()
  merchantName?: string;

  @ApiPropertyOptional({
    example: 'A brief desctription',
    default: 'A brief desctription',
  })
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' })
  @IsUUID()
  @IsOptional()
  expenseCategoryId?: string;

  @ApiPropertyOptional({ example: 100.0, default: 0.0 })
  @IsOptional()
  amount?: number;

  @ApiPropertyOptional({
    example: '2024-03-15T00:00:00.000Z',
    default: '2024-03-15T00:00:00.000Z',
  })
  @IsDate()
  @IsOptional()
  @Transform(({ value }) => (value ? new Date(value) : value))
  transactionDate?: Date;

  @ApiPropertyOptional({
    description: 'expense receipt',
    type: 'string',
    format: 'base64',
  })
  @IsOptional()
  @IsBase64()
  receiptImage?: any;
}

export class CreateExpenseReportDto {
  @ApiPropertyOptional({ example: 'March Expenses', default: 'March Expenses' })
  @IsString()
  reportTitle!: string;

  @ApiProperty({ type: [ManualExpenseCreateDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManualExpenseCreateDto)
  expenses!: ManualExpenseCreateDto[];

  @ApiPropertyOptional({
    enum: ReportStatusEnum,
    default: ReportStatusEnum.DRAFT,
  })
  @IsOptional()
  status?: ReportStatusEnum;
}
