import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { StatusEnum } from '../enums/status.enum';

@Entity('company_employees')
export class CompanyEmployee {
  @PrimaryColumn({ name: 'employee_external_id' })
  employeeExternalId: string;

  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name' })
  lastName: string;

  @Column()
  email: string;

  @Column({ name: 'job_title' })
  jobTitle: string;

  @Column({ name: 'department_name' })
  departmentName: string;

  @Column({ name: 'department_external_id' })
  departmentExternalId: string;

  @Column()
  role: string;

  @Column({ type: 'varchar', nullable: true, name: 'manager_id' })
  manager: string | null;

  @Column({
    type: 'enum',
    enum: StatusEnum,
    default: StatusEnum.ACTIVE,
    name: 'status',
  })
  status: StatusEnum;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;
}
