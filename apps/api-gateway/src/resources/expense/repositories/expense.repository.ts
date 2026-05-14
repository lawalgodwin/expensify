import { AbstractRepository } from '@app/common/database/abstract.repository';
import { Expense } from '@app/common/entities';
import { Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

export class ExpenseRepository extends AbstractRepository<Expense> {
  protected logger: Logger;
  constructor(
    @InjectRepository(Expense) expenseRepository: Repository<Expense>,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {
    super(expenseRepository);
  }
}
