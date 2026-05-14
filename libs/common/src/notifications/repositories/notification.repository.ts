import { AbstractRepository } from '../../database/abstract.repository';
import { Notifications } from '../../entities';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

export class NotificationRepository extends AbstractRepository<Notifications> {
  protected logger = new Logger(NotificationRepository.name);
  constructor(
    @InjectRepository(Notifications)
    notificationsRepository: Repository<Notifications>,
  ) {
    super(notificationsRepository);
  }
}
