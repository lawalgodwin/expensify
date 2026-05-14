import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { DepartmentRepository } from '../repositories/department.repository';
import {
  DepartmentCreateDto,
  DepartmentEditDto,
} from '../dto/department-create.dto';
import { Department, User, Company } from '@app/common/entities';
import { CompanyService } from './company.service';
import { LeaderType } from '../enums/company.enum';
import { FindManyOptions, FindOneOptions, In, EntityManager } from 'typeorm';
import {
  DEPARTMENT_NOT_FOUND,
  MANAGER_ALREADY_ASSIGNED,
  USER_NOT_FOUND,
} from '../constants';
import { UsersRepository } from '../../users/repositories/users.repository';

@Injectable()
export class DepartmentService {
  constructor(
    private readonly departmentRepository: DepartmentRepository,
    private readonly userRepository: UsersRepository,
    private readonly companyService: CompanyService,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  async createDepartment(
    currentUser: User,
    dto: DepartmentCreateDto | DepartmentEditDto,
  ) {
    return this.entityManager.transaction(async (transactionManager) => {
      const { membersIds, managerId, departmentHeadId, departmentCode } = dto;
      const currentCompany = currentUser.company;
      const departmentObj = this.departmentRepository.create(dto);
      departmentObj.company = currentUser.company;
      departmentObj.departmentExternalId = departmentCode
        ? departmentCode
        : null;
      departmentObj.createdBy = currentUser;

      const department = await this.departmentRepository.save(
        departmentObj,
        transactionManager,
      );

      department.members = membersIds?.length
        ? await this.addOrUpdateMembersDepartment(
            currentCompany.companyId,
            department.departmentId,
            membersIds,
            transactionManager,
          )
        : [];

      if (managerId)
        await this.assignLeaderToDepartment(
          currentCompany.companyId,
          department,
          managerId,
          LeaderType.MANAGER,
          transactionManager,
        );

      if (departmentHeadId)
        await this.assignLeaderToDepartment(
          currentCompany.companyId,
          department,
          departmentHeadId,
          LeaderType.HEAD,
          transactionManager,
        );

      const { members, ...result } = await this.departmentRepository.save(
        department,
        transactionManager,
      );
      return result;
    });
  }

  async allDepartmantsInCompany(criteria: FindManyOptions<Department>) {
    const departments = await this.departmentRepository.findAll(criteria);
    return departments;
  }

  async departmentDetail(criteria: FindOneOptions<Department>) {
    const department = await this.departmentRepository.findOne(criteria);
    if (!department) throw new NotFoundException(DEPARTMENT_NOT_FOUND);
    const {
      head,
      manager,
      createdBy,
      members: _depMembers,
      company: _owningCompany,
      ...result
    } = department;
    return {
      membersCount: department.members.length,
      ...result,
      createdBy,
      manager,
      head,
    };
  }

  async deleteDepartment(currentUser: User, departmentId: string) {
    const companyId = currentUser.company.companyId;
    return this.departmentRepository.delete({
      company: { companyId },
      departmentId,
    });
  }

  async removeMember(
    currentCompany: Company,
    departmentId: string,
    userId: string,
  ) {
    return this.departmentRepository.removeMemberFromDepartment(
      currentCompany,
      departmentId,
      userId,
    );
  }

  async updateDepartment(
    criteria: FindOneOptions<Department>,
    dto: DepartmentEditDto,
  ) {
    return this.entityManager.transaction(async (transactionManager) => {
      const userRepo = this.entityManager.getRepository(User);
      const { membersIds, managerId, departmentHeadId, departmentCode } = dto;
      const department = await this.departmentRepository.findOne(criteria);
      if (!department) throw new NotFoundException(DEPARTMENT_NOT_FOUND);

      const companyId = department.company.companyId;
      const { departmentId } = department;

      department.departmentExternalId =
        departmentCode ?? department.departmentExternalId;
      department.departmentName =
        dto.departmentName ?? department.departmentName;
      department.isActive = dto.isActive ?? department.isActive;
      department.description = dto.description ?? department.description;

      const newManager = managerId
        ? await userRepo.findOne({
            where: { company: { companyId }, userId: managerId },
          })
        : null;
      const newHead = departmentHeadId
        ? await userRepo.findOne({
            where: { company: { companyId }, userId: departmentHeadId },
          })
        : null;

      department.head = newHead ?? department.head;
      department.manager = newManager ?? department.manager;

      department.members = membersIds?.length
        ? await this.addOrUpdateMembersDepartment(
            companyId,
            departmentId,
            membersIds,
            transactionManager,
          )
        : department.members;

      return this.departmentRepository.save(department, transactionManager);
    });
  }

  private async assignLeaderToDepartment(
    companyId: string,
    department: Department,
    leaderId: string,
    leaderType: LeaderType,
    transactionManager: EntityManager,
  ) {
    const newLeader = await this.entityManager
      .getRepository(User)
      .findOneBy({ company: { companyId }, userId: leaderId });

    if (!newLeader) throw new NotFoundException(USER_NOT_FOUND);

    if (leaderType === LeaderType.MANAGER) {
      department.manager = newLeader;
      await this.departmentRepository.save(department, transactionManager);
    } else {
      department.head = newLeader;
      await this.departmentRepository.save(department, transactionManager);
    }
    return newLeader;
  }

  private async addOrUpdateMembersDepartment(
    companyId: string,
    departmentId: string,
    userIds: string[],
    transactionManager: EntityManager,
  ) {
    const userRepo = this.entityManager.getRepository(User);
    let members = await userRepo.findBy({
      userId: In(userIds),
      company: { companyId },
    });

    if (!members || !members.length)
      throw new NotFoundException('One or more of the members not found ');

    const departmentMembers: User[] = [];
    for (const member of members) {
      member.departmentId = departmentId;
      departmentMembers.push(member);
    }
    return this.userRepository.persistAndFlush(
      departmentMembers,
      transactionManager,
    );
  }
}
