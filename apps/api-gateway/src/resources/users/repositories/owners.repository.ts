import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Owner } from '@app/common/entities/owners.entity';
import { User } from '@app/common/entities/user.entity';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class OwnersRepository extends AbstractRepository<Owner> {
  protected logger = new Logger(OwnersRepository.name);
  constructor(
    @InjectRepository(Owner) ownersRepository: Repository<Owner>,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {
    super(ownersRepository);
  }
}
