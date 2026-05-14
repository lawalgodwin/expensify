// src/entities/department.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  Unique,
} from 'typeorm';
import { User } from './user.entity';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { StatusEnum } from '../enums';

@Entity('departments')
@Unique(['departmentExternalId', 'company'])
export class Department extends AbstractEntity<Department> {
  @PrimaryGeneratedColumn('uuid')
  departmentId: string;

  @Column({ type: 'varchar', nullable: true })
  departmentExternalId?: string | null;

  @Column()
  departmentName: string;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', nullable: true })
  departmentHeadId?: string | null;

  @Column({ type: 'varchar', nullable: true })
  departmentHeadName?: string | null;

  @Column({ type: 'varchar', nullable: true })
  parentDepartmentId?: string | string;

  @Column({
    type: 'enum',
    enum: StatusEnum,
    default: StatusEnum.ACTIVE,
  })
  isActive: StatusEnum;

  @ManyToOne(() => Company, (company) => company.departments, {
    eager: false,
    cascade: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'companyId' })
  @Index()
  company: Company;

  @OneToMany(() => User, (user) => user.department)
  members: User[];

  @ManyToOne(() => User, (user) => user.departmentsCreated, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'createdById' })
  @Index()
  createdBy: User;

  @ManyToOne(() => User, (user) => user.departmentBeingHead, {
    nullable: true,
    eager: false,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'departmentHeadId' })
  head: User;

  @OneToOne(() => User, (user) => user.departmentBeingManaged, {
    nullable: true,
    eager: false,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'managerId' })
  manager: User;
}
