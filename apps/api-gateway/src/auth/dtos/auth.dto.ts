import {
  IsEmail,
  IsNotEmpty,
  IsNumberString,
  IsStrongPassword,
  Validate,
  ValidateIf,
} from 'class-validator';
import { MatchConstraint } from '../../resources/users/dto/create-user.dto';

export class PasswordResetRequestDto {
  @IsEmail()
  email!: string;
}

export class PasswordResetDto {
  @IsNumberString()
  token!: string;
  @IsEmail()
  email!: string;
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  newPassword!: string;
  @ValidateIf((input: PasswordResetDto) => input.newPassword !== undefined)
  @IsNotEmpty({ message: 'confirmPassword is required' })
  // Use the class validator to compare `confirmPassword` to `password`
  @Validate(MatchConstraint, ['newPassword'], {
    message: 'Passwords do not match',
  })
  confirmPassword!: string;
}

export class PasswordChangeDto {
  @IsNotEmpty()
  oldPassword!: string;
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  newPassword!: string;
  @ValidateIf((input: PasswordChangeDto) => input.newPassword !== undefined)
  @IsNotEmpty({ message: 'confirmPassword is required' })
  // Use the class validator to compare `confirmPassword` to `password`
  @Validate(MatchConstraint, ['newPassword'], {
    message: 'Passwords do not match',
  })
  confirmPassword!: string;
}
