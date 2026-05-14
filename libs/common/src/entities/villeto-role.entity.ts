import {
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { RoleEnum as RoleType, StatusEnum } from '../enums';
import { User } from './user.entity';
import { Permission } from './permission.entity';
import { Company } from './company.entity';
import { Invitation } from './invitation.entity';

@Entity('villeto_roles')
@Unique('UQ_Villeto_Role', ['company', 'name'])
export class VilletoRole extends AbstractEntity<VilletoRole> {
  @PrimaryGeneratedColumn('uuid')
  roleId!: string;

  @Column({
    type: 'varchar',
    default: RoleType.EMPLOYEE,
  })
  name!: RoleType | string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({
    type: 'enum',
    enum: StatusEnum,
    default: StatusEnum.ACTIVE,
  })
  isActive!: StatusEnum;

  @ManyToOne(() => Company, (company) => company.roles, {
    onDelete: 'CASCADE',
  })
  company!: Company;

  @ManyToOne(() => User, (user) => user.rolesCreated, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'createdById' })
  @Index()
  createdBy!: User;

  @ManyToMany(() => Permission, (permission) => permission.villetoRoles, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinTable({
    name: 'villeto_role_permissions',
    joinColumn: { name: 'roleId', referencedColumnName: 'roleId' },
    inverseJoinColumn: {
      name: 'permissionId',
      referencedColumnName: 'permissionId',
    },
  })
  permissions!: Permission[];

  @OneToMany(() => User, (user) => user.villetoRole)
  users!: User[];
}
