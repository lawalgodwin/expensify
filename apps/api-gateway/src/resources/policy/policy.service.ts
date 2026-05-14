import { BadRequestException, Injectable } from '@nestjs/common';
import {
  PolicyManageActionType,
  UpdatePolicyDto,
} from './dto/update-policy.dto';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager, FindManyOptions, FindOneOptions, In } from 'typeorm';
import {
  CompanyRole,
  Department,
  ExpenseCategory,
  Policy,
  User,
} from '@app/common/entities';
import { CreatePolicyDto } from '@app/common/dto/policy.dto';
import { PolicyRepository } from './policy.repository';
import { StatusEnum } from '@app/common/enums';

@Injectable()
export class PolicyService {
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly policyRepository: PolicyRepository,
  ) {}

  createNewExpensePolicy(currentUser: User, createPolicyDto: CreatePolicyDto) {
    const { rules, scope, approvers, expenseCategories, ...restDto } =
      createPolicyDto;
    return this.entityManager.transaction(
      async (transactionalEntityManager) => {
        const company = currentUser.company;
        const newPolicy = transactionalEntityManager.create(Policy, restDto);
        newPolicy.createdBy = currentUser;
        newPolicy.company = company;
        const scopeType = scope.type;

        if (scopeType !== 'all') {
          const applicableDepartments = scope.departments?.length
            ? (await transactionalEntityManager.findBy(Department, {
                departmentId: In(scope.departments),
                company: { companyId: company.companyId },
              })) || []
            : [];
          if (applicableDepartments.length !== scope.departments?.length) {
            throw new BadRequestException(
              'One or more departmentIds in scope are invalid',
            );
          }

          const applicableRoles = scope.userRoles?.length
            ? (await transactionalEntityManager.findBy(CompanyRole, {
                roleId: In(scope.userRoles),
                company: { companyId: company.companyId },
              })) || []
            : [];
          if (applicableRoles.length !== scope.userRoles?.length) {
            throw new BadRequestException(
              'One or more roleIds in scope are invalid',
            );
          }
          newPolicy.applicableRoles = applicableRoles;
          newPolicy.scope = scope;
        }

        if (scopeType === 'all') {
          newPolicy.scope = { type: 'all' };
          newPolicy.applicableRoles = [];
          newPolicy.scope.departments = [];
          newPolicy.scope.userRoles = [];
          newPolicy.isApplicableToAllRoles = true;
        }

        newPolicy.rules = rules;

        const listOfApprovers = await transactionalEntityManager.findBy(User, {
          userId: In(approvers),
          company: { companyId: company.companyId },
        });
        if (listOfApprovers.length !== approvers.length) {
          throw new BadRequestException('One or more approvers are invalid');
        }
        newPolicy.approvers = listOfApprovers;

        const listOfExpenseCategories = await transactionalEntityManager.findBy(
          ExpenseCategory,
          {
            categoryId: In(expenseCategories),
            company: { companyId: company.companyId },
          },
        );
        if (listOfExpenseCategories.length !== expenseCategories.length) {
          throw new BadRequestException(
            'One or more expense categories are invalid',
          );
        }
        newPolicy.expenseCategories = listOfExpenseCategories;

        const savedPolicy = await transactionalEntityManager.save(newPolicy);
        await transactionalEntityManager.update(
          ExpenseCategory,
          listOfExpenseCategories.map((category) => category.categoryId),
          {
            isPolicyAttached: true,
          },
        );
        const { company: owningCompany, ...result } = savedPolicy;
        return result;
      },
    );
  }

  async approveOrRejectPolcy(
    currentUser: User,
    policyId: string,
    action: PolicyManageActionType,
  ) {
    const policy = await this.entityManager.findOne(Policy, {
      where: { policyId: policyId },
      relations: ['approvers'],
    });
    if (!policy) {
      throw new BadRequestException('Policy not found');
    }

    const isApprover = policy.approvers?.some(
      (approver) => approver.userId === currentUser.userId,
    );
    if (!isApprover) {
      throw new BadRequestException('You are not an approver for this policy');
    }

    if (action === 'approve') {
      policy.status = StatusEnum.ACTIVE;
    } else if (action === 'reject') {
      policy.status = StatusEnum.IN_ACTIVE;
    } else {
      throw new BadRequestException('Invalid action type');
    }

    const updatedPolicy = await this.entityManager.save(policy);
    return updatedPolicy;
  }

  findAllExpensePolicies(criteria: FindManyOptions<Policy>) {
    const policies = this.policyRepository.findAll(criteria);
    return policies;
  }

  findExpensePolicy(criteria: FindOneOptions<Policy>) {
    const policy = this.entityManager.findOne(Policy, { ...criteria });
    return policy;
  }

  updateExpensePolicy(policyId: string, updatePolicyDto: UpdatePolicyDto) {
    return `This action updates a #${policyId} policy`;
  }

  removeExpensePolicy(id: number) {
    return `This action removes a #${id} policy`;
  }
}
