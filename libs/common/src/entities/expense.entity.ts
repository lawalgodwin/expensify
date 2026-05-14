import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { ExpenseReport } from './report.entity';
import { ReportStatusEnum } from '../enums';
import { Company } from './company.entity';
import { User } from './user.entity';
import { ExpenseCategory } from './category.entity';

@Entity('expenses')
export class Expense extends AbstractEntity<Expense> {
  @PrimaryGeneratedColumn('uuid')
  expenseId: string;

  @Column({ type: 'decimal', default: 0.0, precision: 12, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', nullable: true })
  title: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', nullable: true })
  merchantName: string | null;

  @Column({ type: 'varchar', nullable: true })
  categoryName: string | null;

  @Column({ type: 'varchar', nullable: true })
  receiptUrl: string | null;

  @Column({ type: 'varchar', nullable: true })
  receiptMimeType: string | null;

  // @Column({
  //   type: 'enum',
  //   enum: ReportStatusEnum,
  //   default: ReportStatusEnum.DRAFT,
  // })
  // status: ReportStatusEnum;

  @Column({ type: 'date', default: () => 'CURRENT_DATE' })
  transactionDate: Date;

  @ManyToOne(() => ExpenseReport, (report) => report.expenses, {
    onDelete: 'CASCADE',
  })
  report: ExpenseReport;

  @ManyToOne(() => Company, (company) => company.expenses, {
    onDelete: 'CASCADE',
    eager: false,
  })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  @ManyToOne(() => User, { onDelete: 'SET NULL', eager: false })
  @JoinColumn({ name: 'incuredById' })
  incuredBy: User;

  @ManyToOne(() => ExpenseCategory, { onDelete: 'SET NULL' })
  category: ExpenseCategory;
}
