import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
// import { InviteUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from '@app/common/entities/user.entity';
import { UsersRepository } from './repositories/users.repository';
import {
  EntityManager,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  In,
  Not,
} from 'typeorm';
import {
  generateOTP,
  generateRandomPassword,
  generateRandomToken,
  hash,
} from '@app/common/helpers';
import { ONBOARDING_NOT_FOUND, USER_NOT_FOUND } from '../onboarding/constants';
import { InvitationRepository } from './repositories/invitation.repository';
import { InjectEntityManager } from '@nestjs/typeorm';
import { Department, Invitation, VilletoRole } from '@app/common/entities';
import { DEPARTMENT_NOT_FOUND, INVALID_ROLE_ID } from '../company/constants';
import { WORKER_SERVICE } from '@app/common/constants';
import { ClientProxy } from '@nestjs/microservices';
import {
  InvitationEvent,
  NotificationEvent,
} from '@app/common/notifications/events';
import { SessionService } from '../../auth/services/session.service';
import { InvitationStatusEnum } from '@app/common/enums';
import {
  AdminInvitationDto,
  AdminsInvitationDto,
  EmployeesInvitationDto,
  InvitationCodeVerificationDto,
  PasswordSetDto,
} from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UsersRepository,
    private readonly invitationRepository: InvitationRepository,
    @Inject(WORKER_SERVICE) private readonly client: ClientProxy,
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly sessionService: SessionService,
  ) {}

  async findAll(criteria: FindManyOptions<User>) {
    const { data: rawData, meta } = await this.userRepository.findAll(criteria);
    const data = rawData.map((user) => {
      const { department, manager, ...result } = user;
      const managerName = manager
        ? `${manager.firstName} ${manager.lastName}`
        : null;
      return {
        ...result,
        manager: managerName,
        department: {
          name: department?.departmentName,
          departmentId: department?.departmentId,
        },
      };
    });
    return { data, meta };
  }

  async findOne(criteria: FindOneOptions<User>): Promise<User> {
    const user = await this.userRepository.findOne(criteria);
    if (!user) throw new NotFoundException(USER_NOT_FOUND);
    return user;
  }

  async findOneBy(criteria: FindOptionsWhere<User>) {
    const user = await this.userRepository.findOneBy(criteria);
    if (!user) throw new NotFoundException(USER_NOT_FOUND);
    return user;
  }

  update(id: string, updateUserDto: UpdateUserDto) {
    return `This action updates a #${id} user`;
  }

  async remove(userId: string) {
    await this.userRepository.delete({ userId });
    return 'User deleted sucessfully';
  }

  async saveTemporaryPassword(userId: string, tempPassword: string) {
    const passwordHash = await hash(tempPassword);
    return this.userRepository.update({ userId }, { password: passwordHash });
  }

  async inviteEmployees(currentUser: User, dto: EmployeesInvitationDto) {
    const companyId = currentUser.company.companyId;
    const companyName = currentUser.company.companyName;

    if (dto.employeeIds.length === 0) {
      throw new BadRequestException('No employee IDs provided');
    }

    return this.entityManager.transaction(async (transactionManager) => {
      const invitation = new Invitation({});
      invitation.company = currentUser.company;
      invitation.inviter = currentUser;
      const savedInvite = await this.invitationRepository.save(
        invitation,
        transactionManager,
      );

      const { data: employees } = await this.userRepository.findAll({
        where: {
          userId: In(dto.employeeIds),
          company: { companyId },
        },
        relations: ['company', 'department'],
      });

      if (employees.length === 0) {
        throw new NotFoundException('No employees found');
      }

      for (const employee of employees) {
        const otp = generateOTP(6);

        employee.invitation = savedInvite;
        await transactionManager.save(employee);

        await this.sessionService.setInvitationOtp(employee.email, otp);
        this.client.emit(NotificationEvent.SEND_INVITATION_TO_USER, {
          email: employee.email,
          firstName: employee.firstName,
          lastName: employee.lastName,
          department: employee.department?.departmentName,
          companyName,
          otp,
        });
      }
      return 'Invitations sent successfully';
    });
  }

  async resendInvitation(employeeId: string) {
    const employee = await this.userRepository.findOne({
      where: { userId: employeeId },
      relations: ['company', 'department', 'invitation'],
    });

    if (!employee) throw new NotFoundException(USER_NOT_FOUND);
    if (!employee.invitation)
      throw new BadRequestException('No invitation found for this user');

    const otp = generateOTP(6);
    await this.sessionService.setInvitationOtp(employee.email, otp);

    this.client.emit(NotificationEvent.SEND_INVITATION_TO_USER, {
      email: employee.email,
      firstName: employee.firstName,
      lastName: employee.lastName,
      department: employee.department?.departmentName,
      companyName: employee.company.companyName,
      otp,
    });

    return 'Invitation resent successfully';
  }

  async inviteAdmins(currentUser: User, dto: AdminsInvitationDto) {
    const { admins } = dto;
    const companyId = currentUser.company.companyId;
    const companyName = currentUser.company.companyName;

    if (admins.length === 0) {
      throw new BadRequestException('No user details provided');
    }

    return this.entityManager.transaction(async (transactionManager) => {
      for (const adminDto of admins) {
        const adminUser = await transactionManager.findOne(User, {
          where: { email: adminDto.email, company: { companyId } },
        });

        if (!adminUser) {
          throw new NotFoundException(
            `No user found with email ${adminDto.email} in the company`,
          );
        }

        if (adminUser && adminUser.invitation) {
          throw new BadRequestException(
            `User with email ${adminDto.email} already exists in the company`,
          );
        }

        const role = await transactionManager.findOne(VilletoRole, {
          where: { roleId: adminDto.roleId, company: { companyId } },
        });

        if (!role) {
          throw new NotFoundException(INVALID_ROLE_ID);
        }
        const { email, firstName, lastName } = adminUser;

        const existingUser = await this.userRepository.findOne({
          where: { email, company: { companyId } },
        });

        if (!existingUser)
          throw new NotFoundException('User not found in the company');

        if (existingUser.invitation) {
          throw new BadRequestException(
            `User with email ${email} already invited to the company`,
          );
        }

        const invitation = new Invitation({});
        invitation.company = currentUser.company;
        invitation.inviter = currentUser;
        const savedInvite = await this.invitationRepository.save(
          invitation,
          transactionManager,
        );

        const otp = generateOTP(6);
        await this.sessionService.setInvitationOtp(email, otp);

        existingUser.villetoRole = role;
        existingUser.position = role.name;
        existingUser.invitation = savedInvite;

        if (adminDto.percentageOfOwnership) {
          existingUser.percentageOfOwnership = adminDto.percentageOfOwnership;
        }

        this.client.emit(NotificationEvent.SEND_INVITATION_TO_USER, {
          email,
          firstName,
          lastName,
          companyName,
          otp,
        });
        await transactionManager.save(existingUser);
      }

      return 'Admin invitations sent successfully';
    });
  }

  async setUserPassword(dto: PasswordSetDto): Promise<string> {
    const { email, password } = dto;
    return this.entityManager.transaction(async (transactionManager) => {
      const user = await this.userRepository.findOne({
        where: { email },
        relations: ['invitation'],
      });

      if (!user) throw new NotFoundException(USER_NOT_FOUND);

      if (!user.invitation)
        throw new BadRequestException('No invitation found for this user');

      const passwordHash = await hash(password);
      user.password = passwordHash;
      user.invitation.invitationStatus = InvitationStatusEnum.ACCEPTED;

      await transactionManager.save(user);
      await transactionManager.save(user.invitation);

      return 'Password set successfully';
    });
  }

  async validateUserInvitation(
    dto: InvitationCodeVerificationDto,
  ): Promise<string> {
    const { email, otp } = dto;
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['invitation'],
    });

    if (!user) throw new NotFoundException(USER_NOT_FOUND);

    if (!user.invitation)
      throw new BadRequestException('No invitation found for this user');

    const isOtpValid = await this.sessionService.validateInvitationOtp(
      email,
      otp,
    );

    if (!isOtpValid) throw new BadRequestException('Invalid or expired OTP');

    return 'Invitation is Valid';
  }
}
