import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Company } from '@app/common/entities/company.entity';
import { Logger, Injectable } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  FindOneOptions,
  FindOptionsWhere,
  Repository,
} from 'typeorm';

@Injectable()
export class CompanyRepository extends AbstractRepository<Company> {
  protected logger = new Logger(CompanyRepository.name);
  constructor(
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    @InjectEntityManager() private readonly enityManager: EntityManager,
  ) {
    super(companyRepository);
  }

  async findOne(criteria: FindOneOptions<Company>) {
    return this.companyRepository.findOne(criteria);
  }
}
