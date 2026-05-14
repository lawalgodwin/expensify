import { AbstractRepository } from '@app/common/database/abstract.repository';
import { User } from '@app/common/entities/user.entity';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class UsersRepository extends AbstractRepository<User> {
  protected logger = new Logger(UsersRepository.name);
  constructor(
    @InjectRepository(User) usersRepository: Repository<User>,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {
    super(usersRepository);
  }
}
