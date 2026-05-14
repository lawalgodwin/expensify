import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { Expense } from './expense.entity';
import { Company } from './company.entity';
import { User } from './user.entity';
import {
  PolicyCheckStatusEnum,
  ReportApprovalStatusEnum,
  ReportStatusEnum,
} from '../enums';

@Entity('reports')
export class ExpenseReport extends AbstractEntity<ExpenseReport> {
  @PrimaryGeneratedColumn('uuid')
  reportId!: string;

  @Column()
  reportTitle!: string;

  @Column({
    type: 'enum',
    enum: ReportStatusEnum,
    default: ReportStatusEnum.DRAFT,
  })
  status!: ReportStatusEnum;

  @Column({
    type: 'enum',
    enum: PolicyCheckStatusEnum,
    default: PolicyCheckStatusEnum.NOT_EVALUATED,
  })
  policyStatus!: PolicyCheckStatusEnum;

  @Column({
    type: 'enum',
    enum: ReportApprovalStatusEnum,
    default: ReportApprovalStatusEnum.NOT_STARTED,
  })
  approvalStatus!: ReportApprovalStatusEnum;

  @ManyToOne(() => Company, (company) => company.reports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @ManyToOne(() => User, (staff) => staff.reports, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'reporterId' })
  reporter!: User;

  @OneToMany(() => Expense, (expense) => expense.report, {
    onDelete: 'SET NULL',
  })
  expenses!: Expense[];
}
