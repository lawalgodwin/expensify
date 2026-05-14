import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsNumber,
  IsArray,
  IsNotEmpty,
  ValidateNested,
  IsString,
  IsUUID,
  IsBoolean,
} from 'class-validator';
import type {
  PolicyRuleType,
  Currency,
  EnforcementAction,
  PolicyTimeUnit,
  ScopeType,
  LocationScope,
} from '../types/policy.type';
import { time } from 'console';

export class PolicyRule {
  @IsEnum([
    'spend_limit',
    'receipt_requirement',
    'time_limit',
    'frequency_limit',
  ])
  type!: PolicyRuleType;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  amount!: number; // For spend_limit and receipt_requirement
  @IsOptional()
  @IsEnum(['daily', 'weekly', 'monthly', 'yearly'])
  timeUnit!: PolicyTimeUnit; // For time_limit and frequency_limit
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  receiptAmountThreshold?: number; // For receipt_requirement
  @IsOptional()
  @IsBoolean()
  receiptNeeded?: boolean; // For receipt_requirement
  @IsOptional()
  @IsEnum(['NGN', 'GHS', 'ZAR', 'KES'])
  currency!: Currency; // For spend_limit
  @IsEnum(['block', 'warn', 'notify'])
  enforcementAction!: EnforcementAction;
}

export class PolicyScope {
  @IsEnum(['all', 'specific'])
  type!: ScopeType;
  @IsArray()
  @IsUUID(undefined, {
    each: true,
    message: 'Each department must be a valid UUID',
  })
  @IsOptional()
  @ApiProperty({
    description:
      'The UUIDs of the Departments the policy applies to (for specific scope)',
  })
  departments?: string[]; // For specific scope
  @IsArray()
  @IsOptional()
  @IsUUID(undefined, {
    each: true,
    message: 'Each user role must be a valid UUID',
  })
  @ApiProperty({
    description:
      'The UUIDs of the User Roles the policy applies to (for specific scope)',
  })
  userRoles?: string[]; // For specific scope
  @IsOptional()
  @IsEnum(['nigeria', 'ghana', 'south_africa', 'kenya'])
  location?: LocationScope; // For specific scope
}

export class CreatePolicyDto {
  @ApiProperty({ example: 'Meal', description: 'The name of the policy' })
  @IsNotEmpty()
  name!: string;
  @ApiProperty({
    example: 'Policy to limit meal expenses',
    description: 'A brief description of the policy',
  })
  @IsNotEmpty()
  @IsOptional()
  description?: string;
  @ApiProperty({
    type: [PolicyRule],
    description: 'The rules that define the policy',
    example: [
      {
        type: 'spend_limit',
        timeUnit: 'daily',
        amount: 100,
        currency: 'NGN',
        enforcementAction: 'block',
      },
      {
        type: 'receipt_requirement',
        receiptNeeded: true,
        receiptAmountThreshold: 50,
        currency: 'NGN',
        enforcementAction: 'block',
      },
    ],
  })
  @IsArray()
  @Type(() => PolicyRule)
  @ValidateNested({ each: true })
  rules!: PolicyRule[];

  @ApiProperty({
    type: PolicyScope,
    description: 'The scope of the policy',
    example: {
      type: 'specific',
      departments: ['uuid-dept-1'],
      userRoles: ['uuid-role-1'],
      location: 'nigeria',
    },
  })
  @ValidateNested()
  @Type(() => PolicyScope)
  scope!: PolicyScope;

  @ApiProperty({
    example: ['uuid-user-1'],
    description: 'List of approver user IDs',
  })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @Transform(({ value }) => {
    if (!Array.isArray(value)) return value;
    return value.map((v) => String(v));
  })
  approvers!: string[];

  @ApiProperty({
    example: ['uuid-category-1'],
    description: 'List of expense category IDs',
  })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @Transform(({ value }) => {
    if (!Array.isArray(value)) return value;
    return value.map((v) => String(v));
  })
  expenseCategories!: string[];
}
