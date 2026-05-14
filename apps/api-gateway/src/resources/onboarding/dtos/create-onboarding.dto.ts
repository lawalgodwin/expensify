import { AccountType, ProductModule } from '@app/common/enums';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsBase64,
  IsEmail,
  IsFQDN,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
} from 'class-validator';

export class OnboardingStartDto {
  @ApiProperty({ example: 'John' })
  @IsNotEmpty()
  contactFirstName!: string;
  @ApiProperty({ example: 'Doe' })
  @IsNotEmpty()
  contactLastName!: string;
  @ApiProperty({ example: 'Acme Corp' })
  @IsNotEmpty()
  companyName!: string;
  @ApiProperty({
    enum: AccountType,
    examples: [AccountType.ENTERPRISE, AccountType.DEMO],
    default: AccountType.DEMO,
  })
  @IsNotEmpty()
  accountType!: AccountType;
  @ApiProperty({ example: 'john.doe@example.com' })
  @IsEmail()
  contactEmail?: string;
}

export class OnGoingOnboardingAccountConfirmationDto {
  @IsEmail({}, { message: 'Invalid email format' })
  // @IsCorporateEmail({ message: 'Use your corporate/work email (no Gmail/Yahoo/etc.)' })
  email!: string;
}

export class OnGoingOnboardingDetailFetchDto {
  @IsEmail({}, { message: 'Invalid email format' })
  // @IsCorporateEmail({ message: 'Use your corporate/work email (no Gmail/Yahoo/etc.)' })
  email!: string;
  @IsNumberString()
  otp!: string;
}

export class CreateOnboardingDto {
  @ApiProperty({ example: 'john.doe@example.com' })
  @IsEmail()
  contactEmail!: string;
  @ApiProperty({ example: 'John' })
  @IsNotEmpty()
  contactFirstName!: string;
  @ApiProperty({ example: 'Doe' })
  @IsNotEmpty()
  contactLastName!: string;
  // @ApiProperty({ example: '+123-456-7890' })
  // contactPhone: string;
  // @ApiProperty({ example: 'Acme Corp' })
  // businessName?: string;
  @ApiProperty({
    enum: AccountType,
    example: AccountType.BUSINESS,
    default: AccountType.DEMO,
  })
  @IsNotEmpty()
  accountType?: AccountType;
}

class BeneficiaryOwnerCreateDto {
  @IsNotEmpty()
  @ApiProperty({ example: 'Andrew' })
  firstName!: string;
  @IsNotEmpty()
  @ApiProperty({ example: 'Steel' })
  lastName!: string;
  @IsNotEmpty()
  @ApiProperty({ example: 'andrew.steel@example.com' })
  email!: string;
  @IsNotEmpty()
  @ApiProperty({ example: '+123-456-7890' })
  phone?: string;
  @IsNotEmpty()
  ownershipPercentage!: number;
}

class ControllingOfficerCreateDto {
  @IsNotEmpty()
  @ApiProperty({ example: 'Lawrence' })
  firstName!: string;
  @ApiProperty({ example: 'Deji' })
  lastName!: string;
  @IsNotEmpty()
  @ApiProperty({ example: 'deji.lawrence@example.com' })
  email!: string;
  @IsNotEmpty()
  @ApiPropertyOptional({ example: '+123-456-7890' })
  phone?: string;
  // position: string;
}

class SpendLimitDto {
  lower!: number;
  upper!: number;
}

export class Step1Dto {
  // @ApiProperty({ example: 'Acme Corp' })
  // @IsString()
  // @IsNotEmpty()
  // businessName?: string;
  @ApiProperty({ example: 'Acme Corp' })
  @IsString()
  @IsNotEmpty()
  companyName?: string;
  @ApiProperty({
    example: 'Nigeria',
    description: 'Country where the company is registered',
  })
  @IsNotEmpty()
  countryOfRegistration!: string;
  @ApiProperty({
    examples: ['www.acmecorp.com', 'https://www.acmecorp.com', 'acmecorp.com'],
  })
  @IsNotEmpty()
  @IsFQDN()
  websiteUrl!: string;
  @ApiProperty({ example: '+123-456-7890' })
  @IsNotEmpty()
  @Allow()
  contactPhone?: string;

  @ApiPropertyOptional({ description: 'Base64 encoded logo image' })
  @IsBase64()
  @IsOptional()
  logo?: string;
}

export class Step2Dto {
  @IsArray()
  businessOwners!: BeneficiaryOwnerCreateDto[];
  // @IsArray()
  // officers: ControllingOfficerCreateDto[];
}

export class Step3Dto {
  spendLimit!: SpendLimitDto;
  additionalInfo!: string;
}

export class Step4Dto {
  @ApiProperty({
    example: [
      ProductModule.CORPORATE_EXPENSE_MANAGEMENT,
      ProductModule.CARD_MANAGEMENT,
      ProductModule.PAYROLL_AUTOMATION,
      ProductModule.VENDOR_MANAGEMENT,
      ProductModule.ACCOUNT_PAYABLE_AND_RECEIVABLE_SOLUTIONS,
    ],
  })
  @IsArray()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.split(',') : value,
  )
  productModules!: ProductModule[];
}

export class OnboardingContinuityDto {
  step0ne?: Step1Dto;
  stepTwo?: Step2Dto;
  stepThree?: Step3Dto;
  stepFour?: Step4Dto;
}

export class OnboardingCompletionDto {
  @ApiProperty({ description: 'Unique identifier for the onboarding process' })
  @IsUUID()
  onboardingId!: string;
}
