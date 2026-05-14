import { Logger } from '@nestjs/common';
import {
  DeepPartial,
  EntityManager,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { UpsertOptions } from 'typeorm/repository/UpsertOptions.js';

export abstract class AbstractRepository<T extends ObjectLiteral> {
  protected abstract readonly logger: Logger;
  constructor(private readonly entityRepository: Repository<T>) {}

  protected getRepository(entityManager?: EntityManager): Repository<T> {
    return entityManager
      ? entityManager.getRepository<T>(this.entityRepository.metadata.target)
      : this.entityRepository;
  }

  create(entityLike: DeepPartial<T>, entityManager?: EntityManager): T {
    const repository = this.getRepository(entityManager);
    return repository.create(entityLike);
  }

  async save(
    entity: DeepPartial<T>,
    entityManager?: EntityManager,
  ): Promise<T> {
    const repository = this.getRepository(entityManager);
    return repository.save(entity);
  }

  async saveMany(
    entities: DeepPartial<T>[],
    entityManager?: EntityManager,
  ): Promise<T[]> {
    const repository = this.getRepository(entityManager);
    return repository.save(entities);
  }

  async findOne(
    criteria: FindOneOptions<T>,
    entityManager?: EntityManager,
  ): Promise<T | null> {
    const repository = this.getRepository(entityManager);
    return repository.findOne(criteria);
  }

  async findOneBy(
    where: FindOptionsWhere<T>,
    entityManager?: EntityManager,
  ): Promise<T | null> {
    const repository = this.getRepository(entityManager);
    return repository.findOneBy(where);
  }

  async findAll(
    criteria: FindManyOptions<T> = {},
    entityManager?: EntityManager,
  ) {
    const repository = this.getRepository(entityManager);
    const [result, count] = await repository.findAndCount(criteria);
    return {
      data: result,
      meta: {
        totalCount: count,
        totalPages: Math.ceil(count / (criteria.take || count)),
        currentPage: criteria.skip
          ? Math.floor(criteria.skip / (criteria.take || count)) + 1
          : 1,
        limit: criteria.take || count,
      },
    };
  }

  async update(
    criteria: FindOptionsWhere<T>,
    partialEntity: QueryDeepPartialEntity<T>,
    entityManager?: EntityManager,
  ): Promise<T | null> {
    const repository = this.getRepository(entityManager);
    await repository.update(criteria, partialEntity);
    return this.findOneBy(criteria);
  }

  async upsert(
    entities: QueryDeepPartialEntity<T>[],
    conflictPathsOrOptions: string[] | UpsertOptions<T>,
    // conflictPaths: (keyof T)[],
    entityManager?: EntityManager,
  ): Promise<void> {
    const repository = this.getRepository(entityManager);
    await repository.upsert(entities, conflictPathsOrOptions);
    // .createQueryBuilder()
    // .insert()
    // .into(repository.metadata.target)
    // .values(entities)
    // .orUpdate({
    //   conflict_target: conflictPaths as string[],
    //   overwrite: Object.keys(entities[0]),
    // })
    // .execute();
  }

  async delete(
    criteria: FindOptionsWhere<T>,
    entityManager?: EntityManager,
  ): Promise<void> {
    const repository = this.getRepository(entityManager);
    await repository.delete(criteria);
  }

  async softDelete(
    criteria: FindOptionsWhere<T>,
    entityManager?: EntityManager,
  ): Promise<{ affected?: number }> {
    const repository = this.getRepository(entityManager);
    return repository.softDelete(criteria);
  }

  async persistAndFlush(
    entity: T[],
    entityManager?: EntityManager,
  ): Promise<T[]> {
    const repository = this.getRepository(entityManager);
    return repository.save(entity);
  }
}
