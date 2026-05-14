import { PartialType, ApiProperty, OmitType } from '@nestjs/swagger';
import {
  CreateExpenseReportDto,
  ManualExpenseCreateDto,
} from './create-expense.dto';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateExpenseDto extends PartialType(ManualExpenseCreateDto) {}

export class ReportExpensesUpdateDto extends ManualExpenseCreateDto {
  @ApiProperty({ example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' })
  @IsUUID()
  @IsOptional()
  expenseId: string;
}

export type ReportExpensesUpdateType =
  | ReportExpensesUpdateDto
  | ManualExpenseCreateDto;

export class ReportUpdateDto extends PartialType(CreateExpenseReportDto) {
  @ApiProperty({ type: [ReportExpensesUpdateDto] })
  @Type(() => ReportExpensesUpdateDto)
  @ValidateNested({ each: true })
  expenses?: ReportExpensesUpdateDto[];
}
