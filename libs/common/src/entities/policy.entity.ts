import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  VersionColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { ExpenseCategory } from './category.entity';
import { User } from './user.entity';
import { SpendLimitPeriodEnum, StatusEnum } from '../enums';
import { CompanyRole } from './company-role.entity';
import { PolicyEnforcementActionEnum } from '../enums/policy.enum';
import { PolicyRule, PolicyScope } from '../dto/policy.dto';

@Entity({ name: 'policies' })
export class Policy extends AbstractEntity<Policy> {
  @PrimaryGeneratedColumn('uuid')
  policyId!: string;

  @Column()
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ enum: StatusEnum, default: StatusEnum.IN_ACTIVE })
  status!: StatusEnum;

  @Column({ default: true })
  isApplicableToAllRoles!: boolean;

  @Column({
    enum: PolicyEnforcementActionEnum,
    default: PolicyEnforcementActionEnum.NONE,
  })
  enforcementAction!: PolicyEnforcementActionEnum;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0.0 })
  spendLimit!: number;

  @Column({
    enum: SpendLimitPeriodEnum,
    length: 20,
    default: SpendLimitPeriodEnum.DAILY,
  })
  spendLimitPeriod!: SpendLimitPeriodEnum;

  @Column({ type: 'json', nullable: true })
  rules!: PolicyRule[];

  @Column({ type: 'simple-json', nullable: true })
  scope!: PolicyScope;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'creatorId' })
  createdBy?: User;

  @ManyToMany(() => User, (user) => user.approvedPolicies, {
    onDelete: 'CASCADE', // Or 'SET NULL' based on your needs
    nullable: true,
  })
  @JoinTable({ name: 'policy_approvers' })
  approvers?: User[];

  @ManyToMany(() => ExpenseCategory, (category) => category.policies, {
    onDelete: 'CASCADE', // Or 'SET NULL' based on your needs
    nullable: true,
  })
  @JoinTable({ name: 'policy_expense_categories' }) // Junction table name
  expenseCategories!: ExpenseCategory[];

  @ManyToOne(() => Company, (company) => company.policies, {
    onDelete: 'CASCADE',
  })
  company!: Company;

  @ManyToMany(() => CompanyRole, (role) => role.policies, {
    onDelete: 'CASCADE',
  })
  @JoinTable({ name: 'policy_applicable_roles' })
  applicableRoles!: CompanyRole[];

  @VersionColumn()
  version!: number;
}
