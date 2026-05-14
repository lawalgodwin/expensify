import {
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AccountType } from '../enums/account.enum';
import { AbstractEntity } from '../database/abstract.entity';
import { Onboarding } from './onboarding.entity';
import { ProductModule, StatusEnum } from '../enums';
import { User } from './user.entity';
import { Department } from './department.entity';
import { VilletoRole } from './villeto-role.entity';
import { Invitation } from './invitation.entity';
import { ExpenseReport } from './report.entity';
import { Expense } from './expense.entity';
import { ExpenseCategory } from './category.entity';
import { Policy } from './policy.entity';
import { Notifications } from './notification.entity';

@Entity('companies')
@Unique('UQ_COMPANY', [
  'businessName',
  'taxId',
  'registrationId',
  'websiteUrl',
  'contactEmail',
  'contactPhone',
])
export class Company extends AbstractEntity<Company> {
  @PrimaryGeneratedColumn('uuid')
  companyId!: string;

  @Column()
  contactEmail!: string;

  @Column({ nullable: true })
  contactPhone!: string;

  @Column()
  contactFirstName!: string;

  @Column()
  contactLastName!: string;

  @Column()
  companyName!: string;

  @Column({ nullable: true })
  countryOfRegistration!: string;

  @Column({ type: 'varchar', nullable: true })
  businessName!: string | null;

  @Column({ type: 'varchar', nullable: true })
  taxId!: string | null;

  @Column({ type: 'varchar', nullable: true })
  registrationId!: string | null;

  @Column({ type: 'varchar', nullable: true })
  websiteUrl!: string | null;

  @Column({ type: 'varchar', nullable: true })
  address!: string | null;

  @Column({ type: 'varchar', nullable: true })
  logoUrl!: string | null;

  @Column({ type: 'enum', enum: AccountType, default: AccountType.DEMO })
  accountType!: AccountType;

  @Column({
    type: 'simple-array',
    enum: ProductModule,
    default: ProductModule.CORPORATE_EXPENSE_MANAGEMENT,
  })
  productModules!: ProductModule[];

  @Column({ type: 'varchar', nullable: true })
  description!: string | null;

  @Column({
    type: 'enum',
    enumName: 'status_enum',
    enum: StatusEnum,
    default: StatusEnum.ACTIVE,
  })
  status!: StatusEnum;

  @OneToOne(() => Onboarding, { nullable: true })
  onboarding!: Onboarding | null;

  @OneToMany(() => Department, (department) => department.company, {
    onDelete: 'SET NULL',
  })
  departments?: Department[];

  @OneToMany(() => Invitation, (invitation) => invitation.company, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  invitations?: Invitation[];

  @OneToMany(() => User, (user) => user.company, {
    nullable: true,
    cascade: ['insert'],
    onDelete: 'SET NULL',
  })
  users?: User[];

  @OneToMany(() => VilletoRole, (role) => role.company, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn()
  roles?: VilletoRole[];

  @OneToMany(() => ExpenseReport, (report) => report.company, {
    onDelete: 'SET NULL',
    eager: false,
  })
  reports?: ExpenseReport[];

  @OneToMany(() => Expense, (expense) => expense.company, {
    onDelete: 'SET NULL',
    eager: false,
  })
  expenses?: Expense[];

  @OneToMany(() => ExpenseCategory, (category) => category.company, {
    onDelete: 'SET NULL',
    eager: false,
  })
  categories!: ExpenseCategory[];

  @OneToMany(() => Policy, (policy) => policy.company, {
    onDelete: 'SET NULL',
    eager: false,
  })
  policies!: Policy[];

  @OneToMany(() => Notifications, (notification) => notification.company, {
    onDelete: 'SET NULL',
    eager: false,
  })
  notifications!: Notifications[];
}
