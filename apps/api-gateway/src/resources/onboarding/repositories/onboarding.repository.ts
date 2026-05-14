import {
  EntityManager,
  FindManyOptions,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import {
  CreateOnboardingDto,
  OnboardingContinuityDto,
  OnboardingStartDto,
  Step1Dto,
  Step2Dto,
  Step4Dto,
} from '../dtos/create-onboarding.dto';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import {
  Onboarding,
  OnboardingStatusEnum,
} from '@app/common/entities/onboarding.entity';
import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Company } from '@app/common/entities/company.entity';
import { User, VilletoRole, Invitation } from '@app/common/entities';
import {
  InvitationStatusEnum,
  RoleEnum as Position,
  RoleEnum,
  StatusEnum,
} from '@app/common/enums';
import { ONBOARDING_NOT_FOUND } from '../constants';
import { CompanyService } from '../../company/services/company.service';
import { UsersRepository } from '../../users/repositories/users.repository';
import { CompanyRepository } from '../../company/repositories/company.repository';
import { CloudinaryService } from '@app/common/cloudinary/cloudinary.service';
import { UploadApiResponse } from 'cloudinary';

export class OnboardingRepository extends AbstractRepository<Onboarding> {
  protected logger = new Logger(OnboardingRepository.name);
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    @InjectRepository(Onboarding) onboardingRepository: Repository<Onboarding>,
    private readonly companyService: CompanyService,
    private readonly companyRepository: CompanyRepository,
    private readonly userRepository: UsersRepository,
    private readonly cloudinaryService: CloudinaryService,
  ) {
    super(onboardingRepository);
  }

  async startOnboarding(dto: CreateOnboardingDto) {
    // const companyRepository = this.entityManager.getRepository(Company);
    // const newCompany = companyRepository.create(dto);
    // const onboardingObject = this.create({});
    // onboardingObject.company = newCompany;

    return this.entityManager.transaction(async (transactionManager) => {
      const { contactEmail, contactFirstName, contactLastName } = dto;
      const user = transactionManager.create(User, {
        email: contactEmail.toLowerCase(),
        firstName: contactFirstName,
        lastName: contactLastName,
      });
      const newOnboarding = transactionManager.create(Onboarding, {});
      const newCompany = transactionManager.create(Company, {
        ...dto,
        companyName: `${contactEmail} Group`,
        contactEmail: contactEmail.toLowerCase(),
      });
      const createdCompany = await transactionManager.save(Company, newCompany);
      newOnboarding.company = createdCompany;
      const createdOnboarding = await transactionManager.save(
        Onboarding,
        newOnboarding,
      );
      const role = await transactionManager.findOneBy(VilletoRole, {
        name: Position.CONTROLLING_OFFICER,
        company: { companyId: createdCompany.companyId },
      });
      user.villetoRole = role ? role : new VilletoRole({});
      user.position = RoleEnum.CONTROLLING_OFFICER;
      user.company = createdCompany;

      const inivitation = new Invitation({});
      inivitation.company = createdCompany;
      inivitation.invitationStatus = InvitationStatusEnum.ACCEPTED;
      const savedInvite = await transactionManager.save(inivitation);
      user.invitation = savedInvite;
      await transactionManager.save(User, user);

      return createdOnboarding;
    });
  }

  async findOneOnboardingBy(criteria: FindOptionsWhere<Onboarding>) {
    return this.findOneBy(criteria);
  }

  async findAllOnboardings(options?: FindManyOptions<Onboarding>) {
    const result = await this.findAll(options);
    return result;
  }
  async findAndDeleteOnboarding(options: FindOptionsWhere<Onboarding>) {
    return await this.softDelete(options);
  }

  async setUpCompanyDetails(onboardingId: string, dto: Step1Dto) {
    return this.entityManager.transaction(async (transactionManager) => {
      const onboarding = await transactionManager.findOneBy(Onboarding, {
        onboardingId,
      });
      if (!onboarding) throw new NotFoundException(ONBOARDING_NOT_FOUND);
      let uploadResult: UploadApiResponse | null = null;
      const { logo, ...otherCompanyData } = dto;
      if (logo) {
        // convert base64 image to buffor and upload to cloudinary
        const logoBuffer = Buffer.from(logo, 'base64');
        uploadResult = await this.cloudinaryService.uploadBuffer(logoBuffer, {
          folder: 'company-logos',
          resource_type: 'image',
        });
      }
      const logoUrl = uploadResult ? uploadResult.secure_url : null;
      const company = await transactionManager.update(
        Company,
        onboarding.company.companyId,
        { ...otherCompanyData, logoUrl: logoUrl },
      );
      if (onboarding.step < 1) {
        await transactionManager.update(Onboarding, onboarding.onboardingId, {
          step: 1,
        });
      }
      return transactionManager.findOneBy(Onboarding, { onboardingId });
    });
  }

  async addLeaders(onboardingId: string, dto: Step2Dto) {
    return this.entityManager.transaction(async (transactionManager) => {
      const onboarding = await transactionManager.findOneBy(Onboarding, {
        onboardingId,
      });
      if (!onboarding) throw new NotFoundException(ONBOARDING_NOT_FOUND);
      const inivitation = new Invitation({});
      inivitation.company = onboarding.company;
      inivitation.invitationStatus = InvitationStatusEnum.ACCEPTED;
      const savedInvite = await transactionManager.save(inivitation);

      const { businessOwners } = dto;
      const owners = await Promise.all(
        businessOwners.map(async (owner) => {
          const user = transactionManager.create(User, { ...owner });
          user.position = Position.OWNER;
          const role = await transactionManager.findOneBy(VilletoRole, {
            name: Position.OWNER,
            company: { companyId: onboarding.company.companyId },
          });
          user.villetoRole = role ? role : new VilletoRole({});
          user.status = StatusEnum.ACTIVE;
          user.company = onboarding.company;
          user.invitation = savedInvite;
          return user;
        }),
      );
      // const controllingOfficers = await Promise.all(
      //   officers.map(async (officer) => {
      //     const user = userRepository.create({ ...officer });
      //     user.position = Position.CONTROLLING_OFFICER;
      //     const role = await roleRepository.findOneBy({
      //       name: Position.CONTROLLING_OFFICER,
      //       company: { companyId: onboarding.company.companyId },
      //     });
      //     user.role = role ? role : new Role({});
      //     user.company = onboarding.company;
      //     return user;
      //   }),
      // );

      await transactionManager.upsert(User, owners, {
        conflictPaths: ['email'],
        skipUpdateIfNoValuesChanged: true,
      });
      // await this.entityManager.getRepository(User).upsert(controllingOfficers, {
      //   conflictPaths: ['email', 'companyId'],
      //   skipUpdateIfNoValuesChanged: true,
      // });
      await transactionManager.save(Company, onboarding.company);
      if (onboarding.step < 2) {
        onboarding.step = 2;
        await this.save(onboarding, transactionManager);
      }
      return transactionManager.findOne(Onboarding, {
        where: { onboardingId },
      });
    });
  }

  async addProductModules(onboardingId: string, dto: Step4Dto) {
    const onboarding = await this.findOneBy({ onboardingId });
    if (!onboarding) throw new NotFoundException(ONBOARDING_NOT_FOUND);
    const company = await this.companyService.update(
      onboarding.company.companyId,
      dto,
    );
    if (onboarding.step < 4) {
      this.update({ onboardingId: onboarding.onboardingId }, { step: 4 });
    }
    return company;
  }

  async updateOnboarding(onboardingId: string, dto: OnboardingContinuityDto) {
    const { step0ne, stepTwo, stepThree, stepFour } = dto;
    const onboarding = await this.findOneBy({ onboardingId });
    if (step0ne) {
      this.update({ onboardingId }, { company: step0ne });
    }
    if (stepFour) {
      this.update({ onboardingId }, { company: stepFour });
    }
  }
}
