import { AbstractRepository } from '@app/common/database/abstract.repository';
import { User, Company, Department } from '@app/common/entities';
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { DepartmentEditDto } from '../dto/department-create.dto';

@Injectable()
export class DepartmentRepository extends AbstractRepository<Department> {
  logger = new Logger(DepartmentRepository.name);
  constructor(
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {
    super(departmentRepository);
  }

  async updateDepartment(
    currentCompany: Company,
    departmentId: string,
    updateDto: DepartmentEditDto,
  ): Promise<Department> {
    const department = await this.findOneBy({
      departmentId,
      company: { companyId: currentCompany.companyId },
    });
    if (!department) {
      throw new NotFoundException(
        `Department with ID ${departmentId} not found`,
      );
    }

    // Validate and fetch department head if provided
    if (updateDto.departmentHeadId) {
      const head = await this.entityManager.getRepository('User').findOneBy({
        userId: updateDto.departmentHeadId,
        company: { companyId: currentCompany.companyId },
      });
      if (!head) {
        throw new NotFoundException(
          `Department head with ID ${updateDto.departmentHeadId} not found`,
        );
      }
      department.head = head as User;
    }

    // Validate and fetch manager if provided
    if (updateDto.managerId) {
      const manager = await this.entityManager
        .getRepository('User')
        .findOneBy({ userId: updateDto.managerId });
      if (!manager) {
        throw new NotFoundException(
          `Manager with ID ${updateDto.managerId} not found`,
        );
      }
      department.manager = manager as User;
    }

    // Validate and fetch all members if provided
    if (updateDto.membersIds && updateDto.membersIds.length > 0) {
      const members = await this.entityManager
        .getRepository('User')
        .findByIds(updateDto.membersIds);

      if (members.length !== updateDto.membersIds.length) {
        throw new BadRequestException(
          `One or more users in membersIds not found`,
        );
      }
      department.members;
    }

    // Update simple fields
    if (updateDto.departmentName)
      department.departmentName = updateDto.departmentName;
    if (updateDto.description !== undefined)
      department.description = updateDto.description;
    if (updateDto.departmentCode)
      department.departmentExternalId = updateDto.departmentCode;

    return this.save(department);
  }

  async addMemberToDepartment(
    currentCompany: Company,
    departmentId: string,
    userId: string,
  ): Promise<Department> {
    const department = await this.findOneBy({
      departmentId,
      company: { companyId: currentCompany.companyId },
    });
    if (!department)
      throw new NotFoundException(
        `Department with ID ${departmentId} not found`,
      );
    const member = await this.entityManager
      .getRepository('User')
      .findOneBy({ userId });
    if (!member)
      throw new NotFoundException(`User with ID ${userId} not found`);
    if (!department.members) {
      department.members = [];
    }
    // Check if the user is already a member
    if (department.members.find((member) => member.userId === userId)) {
      return department; // User is already a member, no action needed
    }
    department.members.push(member as User);
    return this.save(department);
  }

  async removeMemberFromDepartment(
    currentCompany: Company,
    departmentId: string,
    userId: string,
  ): Promise<Department> {
    const department = await this.findOneBy({
      departmentId,
      company: { companyId: currentCompany.companyId },
    });
    if (!department)
      throw new NotFoundException(
        `Department with ID ${departmentId} not found`,
      );
    const memberIndex = department.members?.findIndex(
      (member) => member.userId === userId,
    );
    if (memberIndex === undefined || memberIndex < 0) {
      throw new NotFoundException(
        `User with ID ${userId} is not a member of the department`,
      );
    }
    department.members?.splice(memberIndex, 1);
    return this.save(department);
  }
}
