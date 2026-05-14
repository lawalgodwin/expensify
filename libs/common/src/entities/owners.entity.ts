import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { Company } from './company.entity';
import { User } from './user.entity';

@Entity('owners')
export class Owner extends AbstractEntity<Owner> {
  @PrimaryGeneratedColumn('uuid')
  ownerId: string;
  @Column({ type: 'float', nullable: true })
  ownershipPercentage?: number;
  // @ManyToOne(() => Company, (company) => company.owners, {
  //   cascade: true,
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'companyId' })
  // @Index('IDX_OWNER_COMPANY')
  // company: Company;
  // @OneToOne(() => User, (user) => user.ownerDetails, {
  //   cascade: true,
  //   eager: true,
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'userId' })
  // user: User;
}
