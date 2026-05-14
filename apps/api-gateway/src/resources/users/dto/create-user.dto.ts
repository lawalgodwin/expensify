import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsStrongPassword,
  IsUUID,
  matches,
  Matches,
  Validate,
  ValidateIf,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'Match', async: false })
export class MatchConstraint implements ValidatorConstraintInterface {
  validate(value: any, args: ValidationArguments) {
    const [relatedPropertyName] = args.constraints;
    const relatedValue = (args.object as any)[relatedPropertyName];
    return value === relatedValue;
  }

  defaultMessage?(args: ValidationArguments) {
    const [relatedPropertyName] = args.constraints;
    return `${args.property} must match ${relatedPropertyName}`;
  }
}

export class EmployeesInvitationDto {
  @ApiProperty({
    description: 'List of employee IDs to be invited',
    type: [String],
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '550e8400-e29b-41d4-a716-446655440001',
    ],
  })
  @IsArray()
  @IsUUID('4', { each: true })
  @IsNotEmpty()
  employeeIds!: string[];
}

export class AdminInvitationDto {
  @ApiProperty({
    description: 'Email address of the admin to be invited',
    example: 'john.doe@acme.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Role ID to be assigned to the invited admins',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  roleId!: string;

  @ApiProperty({
    description: 'Percentage of ownership for the invited admins (optional)',
    example: 25,
  })
  @IsOptional()
  percentageOfOwnership?: number;
}

export class AdminsInvitationDto {
  @ApiProperty({
    description: 'List of admins to be invited',
    // type: [AdminInvitationDto],
  })
  @IsArray()
  @Type(() => AdminInvitationDto)
  @ValidateNested({ each: true })
  admins!: AdminInvitationDto[];
}

export class CreateUserDto {}

export class CreateOwnerDto {
  fullName!: string;
  email!: string;
  phoneNumber?: string;
}

export class CreateControllingOfficerDto {
  fullName!: string;
  email!: string;
  phone?: string;
}

export class LeadersDto {
  owners!: CreateOwnerDto[];
  controllingOfficers!: CreateControllingOfficerDto[];
}

export class PasswordSetDto {
  @ApiProperty({
    description: 'The new password for the user',
    example: 'P@ssw0rd123',
  })
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  password!: string;

  @ApiProperty({
    description: 'Confirmation of the new password',
    example: 'P@ssw0rd123',
  })
  // Only validate confirmation when a password was provided
  @ValidateIf((input: PasswordSetDto) => input.password !== undefined)
  @IsNotEmpty({ message: 'confirmPassword is required' })
  // Use the class validator to compare `confirmPassword` to `password`
  @Validate(MatchConstraint, ['password'], {
    message: 'Passwords do not match',
  })
  confirmPassword!: string;

  @ApiProperty({
    description: 'The email of the user whose password is being set',
    example: 'john.doe@acme.com',
  })
  @IsEmail()
  email!: string;
}

export class InvitationCodeVerificationDto {
  @ApiProperty({ example: 'john.doe@acme.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '592648' })
  @IsNumberString()
  otp!: string;
}
