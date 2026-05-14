import { Entity, PrimaryGeneratedColumn } from 'typeorm';
import { AbstractEntity } from '../database/abstract.entity';

@Entity('controlling_officers')
export class ControllingOfficer extends AbstractEntity<ControllingOfficer> {
  @PrimaryGeneratedColumn('uuid')
  controllingOfficerId: string;
}
