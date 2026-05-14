import { PartialType } from '@nestjs/mapped-types';
import { EmployeesInvitationDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(EmployeesInvitationDto) {}
