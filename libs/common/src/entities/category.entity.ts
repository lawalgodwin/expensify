import {
  Column,
  Entity,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { Policy } from './policy.entity';
import { User } from './user.entity';

@Entity('categories')
export class ExpenseCategory extends AbstractEntity<ExpenseCategory> {
  @PrimaryGeneratedColumn('uuid')
  categoryId!: string;

  @Column()
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ default: false })
  isPolicyAttached!: boolean;

  @ManyToMany(() => Policy, (policy) => policy.expenseCategories, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  policies?: Policy[];

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdBy' })
  createdBy!: User;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company!: Company;
}
