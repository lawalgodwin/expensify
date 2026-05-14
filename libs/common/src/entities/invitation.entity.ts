import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { User } from './user.entity';
import { InvitationStatusEnum } from '../enums';

@Entity('invitations')
export class Invitation extends AbstractEntity<Invitation> {
  @PrimaryGeneratedColumn('uuid')
  invitationId: string;

  @Column({
    type: 'enum',
    enum: InvitationStatusEnum,
    default: InvitationStatusEnum.PENDING,
  })
  invitationStatus: InvitationStatusEnum;

  // token should be unique and reasonably sized
  // @Index({ unique: true })
  // @Column({ type: 'varchar', length: 128 })
  // invitationToken!: string;

  @ManyToOne(() => Company, (company) => company.invitations, {
    onDelete: 'CASCADE',
    nullable: false,
    eager: false,
  })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @OneToMany(() => User, (user) => user.invitation, { onDelete: 'CASCADE' })
  invitees: User[];

  @ManyToOne(() => User, (user) => user.invitationsCreated, {
    onDelete: 'SET NULL',
    nullable: true,
    eager: false,
  })
  @JoinColumn({ name: 'inviterId' })
  inviter?: User | null;
}
