import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { VilletoRole } from './villeto-role.entity';
import { CompanyRole } from './company-role.entity';

@Entity('permissions')
export class Permission extends AbstractEntity<Permission> {
  @PrimaryGeneratedColumn('uuid')
  permissionId: string;

  @Column({ type: 'varchar', unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar' })
  resource: string;

  @Column({ type: 'varchar' })
  action: string;

  @ManyToMany(() => VilletoRole, (role) => role.permissions, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    cascade: true,
  })
  villetoRoles: VilletoRole[];

  @ManyToMany(() => CompanyRole, (role) => role.permissions, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    cascade: true,
  })
  companyRoles: CompanyRole[];
}
