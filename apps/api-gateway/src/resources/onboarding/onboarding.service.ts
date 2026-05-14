import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateOnboardingDto,
  OnboardingCompletionDto,
  OnboardingContinuityDto,
  OnboardingStartDto,
  OnGoingOnboardingAccountConfirmationDto,
  OnGoingOnboardingDetailFetchDto,
  Step1Dto,
  Step2Dto,
  Step3Dto,
  Step4Dto,
} from './dtos/create-onboarding.dto';
import { OnboardingRepository } from './repositories/onboarding.repository';
import { OnboardingCategory } from './enums/onboarding.category.enum';
import { COMPANY_NOT_FOUND, ONBOARDING_NOT_FOUND } from './constants';
import { WORKER_SERVICE } from '@app/common/constants';
import { ClientProxy } from '@nestjs/microservices';
import { UsersService } from '../users/users.service';
import {
  COsOnboardingCompletionEvent,
  NotificationEvent,
} from '@app/common/notifications/events';
import { generateOTP, generateRandomPassword } from '@app/common/helpers';
import { EntityManager } from 'typeorm';
import { Onboarding, OnboardingStatusEnum, User } from '@app/common/entities';
import { RoleEnum } from '@app/common/enums';
import { SessionService } from '../../auth/services/session.service';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly onboardingRepository: OnboardingRepository,
    @Inject(WORKER_SERVICE) private client: ClientProxy,
    private readonly usersService: UsersService,
    private readonly sessionService: SessionService,
    private readonly entityManager: EntityManager,
  ) {}
  async createNewOnboarding(dto: CreateOnboardingDto) {
    const newOnboarding = await this.onboardingRepository.startOnboarding(dto);

    const otp = generateOTP(6);
    await this.sessionService.setOnboardingEmailOtp(dto.contactEmail, otp);
    this.client.emit(NotificationEvent.CONFIRM_ONBOARDING, {
      emailAddress: dto.contactEmail,
      companyName: newOnboarding.company.companyName,
      onboardingId: newOnboarding.onboardingId,
      otp,
    });
    return 'Please provide the OTP sent to your email address, to enable us confirm your account';
  }

  async confirmOnboardingExists(dto: OnGoingOnboardingAccountConfirmationDto) {
    const onboarding = await this.onboardingRepository.findOneOnboardingBy({
      company: { contactEmail: dto.email.toLowerCase() },
    });

    if (!onboarding)
      throw new NotFoundException(
        `Onboarding does not exist: ${OnboardingCategory.NEW}`,
      );
    const otp = generateOTP(6);
    await this.sessionService.setOnboardingEmailOtp(dto.email, otp);
    this.client.emit(NotificationEvent.CONFIRM_ONBOARDING, {
      emailAddress: dto.email,
      companyName: onboarding.company.companyName,
      onboardingId: onboarding.onboardingId,
      otp,
    });
    return 'Please provide the OTP sent to your email address, to enable us confirm your account';
  }

  async fetchExitingOnboardingByEmailOtp(dto: OnGoingOnboardingDetailFetchDto) {
    const isValid = await this.sessionService.verifyOnboardingEmailOtp(
      dto.email.toLowerCase(),
      dto.otp,
    );

    if (!isValid) {
      throw new NotFoundException('Invalid or expired OTP');
    }

    const onboarding = await this.onboardingRepository.findOneOnboardingBy({
      company: { contactEmail: dto.email.toLowerCase().trim() },
    });

    if (!onboarding) {
      throw new NotFoundException(ONBOARDING_NOT_FOUND);
    }

    return onboarding;
  }

  async addCompanyDetails(onboardingId: string, step1Dto: Step1Dto) {
    return this.onboardingRepository.setUpCompanyDetails(
      onboardingId,
      step1Dto,
    );
  }

  async onboardLeaders(onboardingId: string, step2Dto: Step2Dto) {
    const onboarding = await this.onboardingRepository.addLeaders(
      onboardingId,
      step2Dto,
    );
    return onboarding;
  }

  async setUpFinanicalPulse(onboardingId: string, step3Dto: Step3Dto) {
    throw new Error('Method not implemented.');
  }

  async addProductModules(onboardingId: string, step4Dto: Step4Dto) {
    const onboarding = await this.onboardingRepository.findOne({
      where: { onboardingId },
      relations: ['company'],
    });
    if (!onboarding) throw new NotFoundException(COMPANY_NOT_FOUND);
    // const companyId = onboarding.company.companyId;
    await this.onboardingRepository.addProductModules(onboardingId, step4Dto);
    // const controllingOfficers = await this.entityManager
    //   .getRepository(User)
    //   .find({
    //     where: {
    //       company: { companyId },
    //       position: RoleEnum.CONTROLLING_OFFICER,
    //     },
    //   });
    // await this.sendDefaultCredentialsToUsers(controllingOfficers, onboarding);
    return this.findOnboardingBy(onboardingId);
  }

  async completeOnboarding(onboardingId: string) {
    const onboarding = await this.onboardingRepository.findOne({
      where: { onboardingId: onboardingId },
      relations: ['company'],
    });
    if (!onboarding) throw new NotFoundException(ONBOARDING_NOT_FOUND);
    const companyId = onboarding.company.companyId;
    await this.onboardingRepository.update(
      { onboardingId: onboarding.onboardingId },
      { onboardingStatus: OnboardingStatusEnum.COMPLETED },
    );
    const controllingOfficers = await this.entityManager
      .getRepository(User)
      .find({
        where: {
          company: { companyId },
          position: RoleEnum.CONTROLLING_OFFICER,
        },
      });
    await this.sendDefaultCredentialsToUsers(controllingOfficers, onboarding);
    await this.onboardingRepository.update(
      { onboardingId: onboarding.onboardingId },
      { onboardingStatus: OnboardingStatusEnum.COMPLETED },
    );
    return 'Onboarding completed successfully';
  }

  async fetchAllOnbaordings() {
    return this.onboardingRepository.findAllOnboardings({
      loadEagerRelations: false,
      order: { createdAt: 'DESC' },
    });
  }

  async findOnboardingBy(id: string) {
    const onboarding = await this.onboardingRepository.findOneOnboardingBy({
      onboardingId: id,
    });

    if (!onboarding) throw new NotFoundException(ONBOARDING_NOT_FOUND);
    return onboarding;
  }

  update(onboardingId: string, dto: OnboardingContinuityDto) {
    const { step0ne, stepTwo, stepThree, stepFour } = dto;
    return `This action updates a #${onboardingId} onboarding`;
  }

  async remove(id: string) {
    const { affected } =
      await this.onboardingRepository.findAndDeleteOnboarding({
        onboardingId: id,
      });
    if (!affected) throw new NotFoundException(ONBOARDING_NOT_FOUND);
    return affected;
  }

  private async sendDefaultCredentialsToUsers(
    users: User | User[],
    onboarding: Onboarding,
  ) {
    const receipients = Array.isArray(users) ? users : [users];
    for (const staff of receipients) {
      // generate a random password for each COs
      // const tempPassword = Math.random().toString(36).slice(-8);
      if (staff.loginCount > 0) {
        return;
      }
      const tempPassword = generateRandomPassword(20);
      // save this default password to the database
      await this.usersService.saveTemporaryPassword(staff.userId, tempPassword);
      // send email to each CO with their login details
      this.client.emit(
        NotificationEvent.CONTROLLING_OFFICER_ONBOARDED,
        new COsOnboardingCompletionEvent(
          staff.email,
          staff.firstName,
          staff.lastName,
          onboarding.companyName || '',
          tempPassword,
        ),
      );
    }
  }
}
