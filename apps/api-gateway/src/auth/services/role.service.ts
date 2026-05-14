import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CompanyRoleRepository,
  VilletoRoleRepository,
} from '../repositories/role.repository';
import { RoleCreateDto, RoleQueryDto, RoleUpdateDto } from '../dtos/role.dto';
import {
  Permission,
  VilletoRole,
  User,
  CompanyRole,
} from '@app/common/entities';
import { RoleEnum as Position, StatusEnum } from '@app/common/enums';
import {
  EntityManager,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  In,
} from 'typeorm';
import { InjectEntityManager } from '@nestjs/typeorm';

@Injectable()
export class RoleService {
  constructor(
    private readonly villetoRoleRepository: VilletoRoleRepository,
    private readonly companyRoleRepository: CompanyRoleRepository,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  async createRole(currentUser: User, dto: RoleCreateDto) {
    const companyId = currentUser.company.companyId;
    const permissions = await this.entityManager.findBy(Permission, {
      permissionId: In(dto.permissionIds),
    });
    const existingRole = await this.entityManager.findOneBy(VilletoRole, {
      name: dto.name,
      company: { companyId },
    });
    if (existingRole)
      throw new ConflictException(
        `A role with the name: ${dto.name} already exists in your company`,
      );
    const role = this.villetoRoleRepository.create({
      name: dto.name,
      description: dto.description,
      isActive: StatusEnum.ACTIVE,
      company: currentUser.company,
      createdBy: currentUser,
      permissions: permissions,
    });

    return this.villetoRoleRepository.save(role);
  }

  async allRoles(
    criteria: FindManyOptions<VilletoRole | CompanyRole>,
    type: 'villeto' | 'company' = 'villeto',
  ) {
    if (type === 'company') {
      const { data: rawData, meta } =
        await this.companyRoleRepository.findAll(criteria);
      const data = rawData.map((role) => {
        const { users, createdBy, ...result } = role;
        // console.log(users);
        return {
          ...result,
          // totalAssignedUsers: users.length,
        };
      });
      return { data, meta };
    }

    const { data: rawData, meta } =
      await this.villetoRoleRepository.findAll(criteria);
    const data = rawData.map((role) => {
      const { users, ...result } = role;
      return {
        ...result,
        totalAssignedUsers: users.length,
      };
    });
    return { data, meta };
  }

  async getRoleBy(criteria: FindOneOptions<VilletoRole>) {
    const role = await this.villetoRoleRepository.findOne(criteria);
    if (!role)
      throw new NotFoundException('Role does not exist in the company');
    const { company, createdBy, permissions, users, ...result } = role;
    return {
      totalAssignedUsers: users.length,
      ...result,
      createdBy,
      permissions,
    };
  }

  async updateRole(criteria: FindOneOptions<VilletoRole>, dto: RoleUpdateDto) {
    const permissions = await this.entityManager.findByIds(
      Permission,
      dto.permissionIds || [],
    );
    const role = await this.villetoRoleRepository.findOne(criteria);
    if (!role)
      throw new NotFoundException('Role does not exist in the company');
    role.name = dto.name || role.name;
    role.description = dto.description || role.description;
    role.permissions = permissions || role.permissions;
    return this.villetoRoleRepository.save(role);
  }

  async deleteRole(criteria: FindOptionsWhere<VilletoRole>) {
    return this.villetoRoleRepository.delete(criteria);
  }
}
