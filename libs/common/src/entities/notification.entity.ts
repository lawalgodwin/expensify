import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';
import { User } from './user.entity';
import { Company } from './company.entity';

@Entity('notifications')
export class Notifications extends AbstractEntity<Notifications> {
  @PrimaryGeneratedColumn('uuid')
  notificationId!: string;

  @Column()
  title!: string;

  @Column()
  message!: string;

  @Column({ default: false })
  isRead!: boolean;

  @ManyToOne(() => User, (user) => user.notifications)
  rececipient!: User;

  @ManyToOne(() => Company, (company) => company.notifications, {
    onDelete: 'CASCADE',
  })
  company!: Company;
}
