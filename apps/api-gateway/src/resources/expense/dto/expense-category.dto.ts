import type { SpendLimitPeriod } from '@app/common/constants';
import { SpendLimitPeriodEnum } from '@app/common/enums';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { A } from 'ollama/dist/shared/ollama.1bfa89da.cjs';

export class ExpenseCategoryDto {
  @IsNotEmpty()
  name: string;
  @IsOptional()
  description?: string;
}

export class CreateExpenseCategoryDto {
  @ArrayNotEmpty()
  categories: ExpenseCategoryDto[];
}

export class ExpensePolicyDto {
  @IsNotEmpty()
  name: string;
  @IsOptional()
  description?: string;
  @IsNotEmpty()
  @ApiProperty({
    description:
      'Specify "ALL" to apply to all roles or provide an array of UUIDs of the roles to which this policy applies',
    example: [
      '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    ],
    default: 'ALL',
  })
  applicableRoles: 'ALL' | string[]; // array of UUIDs of the roles to which this policy applies
  @IsNotEmpty()
  approvalLimit: number; // maximum amount that can be approved without escalation
  @IsNotEmpty()
  @ApiProperty({
    enum: SpendLimitPeriodEnum,
    default: SpendLimitPeriodEnum.DAILY,
  })
  limitTimeFrame: SpendLimitPeriodEnum; // specifies the periood for which the approval limit applies (e.g., "daily", "weekly", "monthly")
  @IsNotEmpty()
  violationWarning?: string; // warning message sent when the policy is violated
  // approvalTimeframe?: string; // timeframe for approvals (e.g., "24 hours", "3 business days")
  @IsNotEmpty()
  escalationPolicy: string; // description of the escalation process for approvals exceeding the limit
  @IsUUID()
  approver: string; // UUID of the user or role responsible for approving this policy creation

  @IsUUID()
  expenseCategoryId: string; // UUID of the associated expense category
}

export class CreateExpensePolicyDto {
  @ArrayNotEmpty()
  policies: ExpensePolicyDto[];
}
