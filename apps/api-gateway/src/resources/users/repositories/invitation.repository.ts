import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Invitation } from '@app/common/entities';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class InvitationRepository extends AbstractRepository<Invitation> {
  protected logger = new Logger(InvitationRepository.name);
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    @InjectRepository(Invitation)
    private readonly invitationRepository: Repository<Invitation>,
  ) {
    super(invitationRepository);
  }
}
