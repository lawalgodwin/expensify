import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Company } from './company.entity';
import { AbstractEntity } from '../database/abstract.entity';
import { Expose } from 'class-transformer';

export enum OnboardingStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('onboardings')
//step should be between 1 and 6
@Check(`"step" >= 1 AND "step" <= 6`)
export class Onboarding extends AbstractEntity<Onboarding> {
  // Define onboarding-specific columns here
  @PrimaryGeneratedColumn('uuid')
  onboardingId!: string;
  @Column({
    type: 'enum',
    enum: OnboardingStatusEnum,
    enumName: 'onboarding_status_enum',
    default: OnboardingStatusEnum.IN_PROGRESS,
  })
  onboardingStatus!: OnboardingStatusEnum;
  @Column({ default: 1 })
  step!: number;
  @OneToOne(() => Company, (company) => company.onboarding, {
    eager: true,
    onDelete: 'CASCADE',
    cascade: ['insert'],
  })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @Expose()
  get contactFullName(): string {
    return `${this.company.contactFirstName} ${this.company.contactLastName}`;
  }

  @Expose()
  get contactEmail(): string {
    return this.company.contactEmail;
  }

  @Expose()
  get contactPhone(): string {
    return this.company.contactPhone;
  }

  @Expose()
  get companyName(): string {
    return this.company.companyName || this.company.businessName || '';
  }
}
