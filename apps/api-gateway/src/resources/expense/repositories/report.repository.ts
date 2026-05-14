import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Expense } from '@app/common/entities';
import { ExpenseReport } from '@app/common/entities/report.entity';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class ExpenseReportRepository extends AbstractRepository<ExpenseReport> {
  protected logger: Logger;
  constructor(
    @InjectRepository(ExpenseReport)
    expenseReportRepository: Repository<ExpenseReport>,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {
    super(expenseReportRepository);
  }
}
