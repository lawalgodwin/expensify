import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Policy } from '@app/common/entities';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

export class PolicyRepository extends AbstractRepository<Policy> {
  protected logger = new Logger(PolicyRepository.name);
  constructor(@InjectRepository(Policy) policyRepository: Repository<Policy>) {
    super(policyRepository);
  }
}
