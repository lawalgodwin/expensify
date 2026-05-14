import { AbstractRepository } from '@app/common/database/abstract.repository';
import { CompanyRole, VilletoRole } from '@app/common/entities';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class VilletoRoleRepository extends AbstractRepository<VilletoRole> {
  protected logger = new Logger(VilletoRoleRepository.name);
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    @InjectRepository(VilletoRole)
    private readonly roleRepository: Repository<VilletoRole>,
  ) {
    super(roleRepository);
  }
}

export class CompanyRoleRepository extends AbstractRepository<CompanyRole> {
  protected logger = new Logger(CompanyRoleRepository.name);
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    @InjectRepository(CompanyRole)
    private readonly roleRepository: Repository<CompanyRole>,
  ) {
    super(roleRepository);
  }
}
