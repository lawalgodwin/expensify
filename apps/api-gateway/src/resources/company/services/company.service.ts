import { Injectable, NotFoundException } from '@nestjs/common';
import { Company } from '@app/common/entities/company.entity';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { EntityManager, FindManyOptions, FindOneOptions, In } from 'typeorm';
import { COMPANY_NOT_FOUND } from '../../onboarding/constants';
import { CompanyRepository } from '../repositories/company.repository';
import { CreateCompanyDto } from '../dto/create-company.dto';
import { ReportService } from '../../expense/services/report.service';
import { ExpenseReport } from '@app/common/entities/report.entity';
import {
  ExpenseCategory,
  Policy,
  VilletoRole,
  User,
} from '@app/common/entities';
import {
  CreateExpenseCategoryDto,
  CreateExpensePolicyDto,
} from '../../expense/dto/expense-category.dto';
import { InjectEntityManager } from '@nestjs/typeorm';
import { INVALID_EXPENSE_CATEGORY } from '../../expense/constants/expense-report.constant';
import { CloudinaryService } from '@app/common/cloudinary/cloudinary.service';

@Injectable()
export class CompanyService {
  constructor(
    private readonly companyRepository: CompanyRepository,
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly cloudinaryService: CloudinaryService,
    private readonly reportService: ReportService,
  ) {}
  create(createCompanyDto: CreateCompanyDto) {
    return 'This action adds a new company';
  }

  findAll() {
    return this.companyRepository.findAll({ loadEagerRelations: false });
  }

  async findOne(criteria: FindOneOptions<Company>): Promise<Company> {
    const company = await this.companyRepository.findOne(criteria);
    if (!company) throw new NotFoundException(COMPANY_NOT_FOUND);
    return company;
  }

  async update(
    companyId: string,
    updateCompanyDto: QueryDeepPartialEntity<Company>,
  ) {
    const company = this.companyRepository.update(
      { companyId },
      updateCompanyDto,
    );
    return company;
  }

  async softDelete(companyId: string) {
    const { affected } = await this.companyRepository.softDelete({ companyId });
    if (!affected)
      throw new NotFoundException(`Company with ID ${companyId} not found`);
    return affected;
  }

  async hardDelete(companyId: string) {
    return this.companyRepository.delete({ companyId });
  }

  async fetchCompanyExpenseCategories(
    companyId: string,
    filterWithPolicies?: boolean,
  ) {
    const company = await this.companyRepository.findOne({
      where: { companyId },
      relations: ['categories', 'categories.policies', 'categories.createdBy'],
    });
    if (!company) throw new NotFoundException(COMPANY_NOT_FOUND);

    if (filterWithPolicies === undefined) {
      return company.categories;
    }

    if (filterWithPolicies === false) {
      return company.categories.filter(
        (category: ExpenseCategory) =>
          !Array.isArray(category.policies) || category.policies.length < 1,
      );
    }

    // Filter categories with at least one policy attached
    const filteredCategories = company.categories?.filter(
      (category: ExpenseCategory) =>
        Array.isArray(category.policies) && category.policies.length > 0,
    );

    return filteredCategories;
  }

  async createCompanyExpenseCategory(
    currentUser: User,
    dto: CreateExpenseCategoryDto,
  ) {
    const company = currentUser.company;
    if (!company) throw new NotFoundException(COMPANY_NOT_FOUND);

    const newCategories = dto.categories.map((category) => {
      const newCategory = new ExpenseCategory({});
      newCategory.name = category.name;
      newCategory.description = category.description || null;
      newCategory.company = company;
      newCategory.createdBy = currentUser;
      return newCategory;
    });

    const category = await this.entityManager.save(
      ExpenseCategory,
      newCategories,
    );
    return category;
  }

  async fetchCompanyExpenseReports(criteria: FindManyOptions<ExpenseReport>) {
    return this.reportService.fetchAllExpenseReports(criteria);
  }

  async createCompanyExpensePolicy(
    currentUser: User,
    dto: CreateExpensePolicyDto,
  ) {
    return this.entityManager.transaction(async (manager) => {
      const company = await manager.findOne(Company, {
        where: { companyId: currentUser.company?.companyId },
        relations: { categories: true },
      });
      if (!company) throw new NotFoundException(COMPANY_NOT_FOUND);

      for (const policy of dto.policies) {
        const category = await manager.findOne(ExpenseCategory, {
          where: {
            categoryId: policy.expenseCategoryId,
            company: { companyId: company.companyId },
          },
          relations: { policies: true },
        });
        if (!category) throw new NotFoundException(INVALID_EXPENSE_CATEGORY);
        const approver = await manager.findOne(User, {
          where: { userId: policy.approver },
        });
        if (!approver) {
          throw new NotFoundException(`Approver not found`);
        }
        let applicableRolesIds = policy.applicableRoles || 'ALL';

        const newPolicy = manager.create(Policy, {});
        newPolicy.name = policy.name;
        newPolicy.description = policy.description || null;
        newPolicy.spendLimit = policy.approvalLimit;
        newPolicy.spendLimitPeriod = policy.limitTimeFrame;
        newPolicy.company = company;
        newPolicy.approvers = [approver];
        newPolicy.createdBy = currentUser;

        if (applicableRolesIds !== 'ALL' && Array.isArray(applicableRolesIds)) {
          const uniqueRoleIds = Array.from(new Set(applicableRolesIds));
          console.log('Unique Role IDs:', uniqueRoleIds);
          const applicableRoles = await manager.find(VilletoRole, {
            where: {
              roleId: In(uniqueRoleIds),
              company: { companyId: company.companyId },
            },
          });
          if (applicableRoles.length !== applicableRolesIds.length) {
            throw new NotFoundException(
              `One or more roles in ${applicableRolesIds} not found`,
            );
          }
          newPolicy.applicableRoles = [...applicableRoles];
        }

        const savedPolicy = await manager.save(Policy, newPolicy);
        // console.log('Saved policy:', savedPolicy);
        console.log('Saved policy:', savedPolicy);
        // category.policies = [savedPolicy];
        category.policies = [...(category.policies || []), savedPolicy];
        await manager.save(category);
      }

      return 'Expense policies created successfully';
    });
  }

  async findCompanyExpenseCategory(companyId: string, categoryId: string) {
    const category = await this.entityManager.findOne(ExpenseCategory, {
      where: {
        categoryId,
        company: { companyId },
      },
      relations: { policies: true, createdBy: true },
    });
    if (!category) throw new NotFoundException(INVALID_EXPENSE_CATEGORY);
    return category;
  }

  async uploadCompanyLogo(currentUser: User, file: Express.Multer.File) {
    const company = await this.companyRepository.findOne({
      where: { companyId: currentUser.company?.companyId },
    });
    if (!company) throw new NotFoundException(COMPANY_NOT_FOUND);

    // Here you would typically upload the file to a storage service (e.g., AWS S3, Google Cloud Storage)
    const uploadResult = await this.cloudinaryService.uploadBuffer(
      file.buffer,
      {
        folder: 'company-logos',
        public_id: `company_${company.companyId}_logo`,
        resource_type: 'image',
      },
    );
    // and get the URL of the uploaded file. For simplicity, we'll just use the filename as the logo URL.
    const logoUrl = uploadResult.secure_url; // Assuming the upload service returns a secure URL

    company.logoUrl = logoUrl;
    await this.companyRepository.save(company);

    return { logoUrl, message: 'Company logo uploaded successfully' };
  }
}
