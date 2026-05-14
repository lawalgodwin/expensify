import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  OneToOne,
  ManyToMany,
} from 'typeorm';
import { Department } from './department.entity';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { VilletoRole } from './villeto-role.entity';
import { RoleEnum as Position, StatusEnum } from '../enums';
import { Invitation } from './invitation.entity';
import { ExpenseReport } from './report.entity';
import { CompanyRole } from './company-role.entity';
import { Policy } from './policy.entity';
import { Notifications } from './notification.entity';

@Entity('users')
export class User extends AbstractEntity<User> {
  @PrimaryGeneratedColumn('uuid')
  userId!: string;

  @Column({ type: 'varchar', nullable: true })
  employeeExternalId?: string | null;

  @Column()
  firstName!: string;

  @Column()
  lastName!: string;

  @Column({ default: 0 })
  loginCount!: number;

  @Column({ unique: true })
  email!: string;

  @Column({
    type: 'enum',
    enum: StatusEnum,
    default: StatusEnum.IN_ACTIVE,
  })
  status!: StatusEnum;

  @Column({ type: 'varchar', nullable: true, select: false })
  password!: string | null;

  @Column({ type: 'varchar', nullable: true })
  jobTitle?: string | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  percentageOfOwnership?: number;

  @Column({ type: 'varchar', nullable: true })
  departmentId?: string | null;

  @Column({ type: 'varchar', nullable: true })
  managerId?: string | null;

  @Column({ type: 'enum', enum: Position, default: Position.EMPLOYEE })
  position!: Position | string;

  @ManyToOne(() => Company, (company) => company.users, {
    eager: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @ManyToOne(() => Department, (department) => department.members, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'departmentId' })
  department?: Department;

  @ManyToOne(() => VilletoRole, (role) => role.users, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'villetoRoleId' })
  villetoRole!: VilletoRole;

  @ManyToOne(() => CompanyRole, (role) => role.users, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'companyRoleId' })
  companyRole!: CompanyRole;

  @OneToMany(() => VilletoRole, (department) => department.createdBy)
  rolesCreated!: VilletoRole[];

  @OneToMany(() => Invitation, (invite) => invite.invitees)
  invitees?: User[]; // list of users invited

  @OneToMany(() => ExpenseReport, (report) => report.reporter, {
    eager: false,
    onDelete: 'SET NULL',
  })
  reports?: ExpenseReport[]; // list of user reports

  // invitations created by this user
  @OneToMany(() => Invitation, (inv) => inv.inviter)
  invitationsCreated?: Invitation[];

  // invitation that created this user (Many users may share one invitation)
  @ManyToOne(() => Invitation, (inv) => inv.invitees, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'invitationId' })
  invitation?: Invitation | null;

  @OneToMany(() => Department, (department) => department.head, {
    nullable: true,
  })
  departmentBeingHead?: Department[];

  // This is the manager of the current user
  @ManyToOne(() => User, (manager) => manager.employees, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'managerId' })
  manager?: User | null;

  // These are the employees under the current user
  @OneToMany(() => User, (employee) => employee.manager, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  employees?: User[];

  // --- department being managed (OneToOne) ---
  @OneToOne(() => Department, (department) => department.manager, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  departmentBeingManaged?: Department | null;

  // departments this user created (inverse)
  @OneToMany(() => Department, (department) => department.createdBy, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  departmentsCreated?: Department[];

  @OneToMany(() => Notifications, (notification) => notification.rececipient, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  notifications?: Notifications[];

  @ManyToMany(() => Policy, (policy) => policy.approvers, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  approvedPolicies!: Policy[];
}
