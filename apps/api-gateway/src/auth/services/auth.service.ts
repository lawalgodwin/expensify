import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../../resources/users/users.service';
import { generateOTP, hash, isMatch } from '@app/common/helpers';
import { SessionService } from './session.service';
import { Notifications, Permission, User } from '@app/common/entities';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { StatusEnum } from '@app/common/enums';
import { PasswordChangeDto, PasswordResetDto } from '../dtos/auth.dto';
import { WORKER_SERVICE } from '@app/common/constants';
import { ClientProxy } from '@nestjs/microservices';
import {
  NotificationEvent,
  PasswordResetOTPEvent,
} from '@app/common/notifications/events';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private sessionService: SessionService,
    @Inject(WORKER_SERVICE) private readonly workerClient: ClientProxy,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    // const user = await this.usersService.findOneBy({ email });
    const user = await this.entityManager
      .getRepository(User)
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.villetoRole', 'role')
      .leftJoinAndSelect('user.company', 'company')
      .leftJoinAndSelect('role.permissions', 'permissions')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();

    if (user && (await isMatch(password, user.password || ''))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any, meta?: Record<string, string>) {
    const payload = { sub: user.userId };
    const accessToken = await this.jwtService.sign(payload);
    const refreshToken = await this.sessionService.createSession(
      user.userId,
      meta,
    );
    await this.entityManager.update(User, user.userId, {
      loginCount: () => 'loginCount + 1',
      status: StatusEnum.ACTIVE,
    });
    return { accessToken, refreshToken };
  }

  async getAllPermissions() {
    return this.entityManager.getRepository(Permission).find({});
  }

  async sendPasswordResetEmail(email: string) {
    const user = await this.usersService.findOne({
      where: { email: email.toLowerCase() },
      relations: ['company'],
    });
    if (!user) {
      throw new NotFoundException('User with this email does not exist');
    }
    // Generate a password reset token and send email logic here
    const resetToken = generateOTP(6); // Example: Generate a 6-digit OTP as reset token
    // Save the reset token and its expiration time in the database (not implemented here)
    await this.sessionService.setPasswordResetOtp(user.email, resetToken);
    // Send the reset token to the user's email (not implemented here)
    this.workerClient.emit(
      NotificationEvent.SEND_PASSWORD_RESET_OTP,
      new PasswordResetOTPEvent(
        user.email,
        user.firstName,
        user.lastName,
        user.company.companyName,
        resetToken,
      ),
    );
    return { message: 'Password reset email sent successfully' };
  }

  async updateOrChangePassword(currentUser: User, dto: PasswordChangeDto) {
    const user = await this.entityManager.findOne(User, {
      where: { userId: currentUser.userId },
      select: ['userId', 'password'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await isMatch(dto.oldPassword, user.password || '');
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New passwords do not match');
    }

    const hashedPassword = await hash(dto.newPassword);
    await this.entityManager.update(User, user.userId, {
      password: hashedPassword,
    });

    return { message: 'Password updated successfully' };
  }

  async completePasswordReset(dto: PasswordResetDto) {
    const user = await this.usersService.findOneBy({
      email: dto.email.toLowerCase(),
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const IsStoredOtpValid = await this.sessionService.validatePasswordResetOtp(
      user.email,
      dto.token,
    );
    if (!IsStoredOtpValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New passwords do not match');
    }

    const hashedPassword = await hash(dto.newPassword);
    await this.entityManager.update(User, user.userId, {
      password: hashedPassword,
    });
    return { message: 'Password reset successfully' };
  }
}
