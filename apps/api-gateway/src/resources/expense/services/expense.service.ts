import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateExpenseDto,
  CreateExpenseReportDto,
  ManualExpenseCreateDto,
} from '../dto/create-expense.dto';
import { UpdateExpenseDto } from '../dto/update-expense.dto';
import { ExpenseRepository } from '../repositories/expense.repository';
import {
  Department,
  Expense,
  ExpenseCategory,
  User,
} from '@app/common/entities';
import { HttpService } from '@nestjs/axios';
import { Base64ExtractDto } from '../dto/base64-extract.dto';
import { catchError, firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { CloudinaryService } from '@app/common/cloudinary/cloudinary.service';
import { InjectEntityManager } from '@nestjs/typeorm';
import {
  EntityManager,
  FindManyOptions,
  FindOneOptions,
  IsNull,
  Not,
} from 'typeorm';
import { ExpenseReport } from '@app/common/entities/report.entity';
import {
  EXPENSE_DELETED_SUCCESSFULLY,
  EXPENSE_NOT_EDITABLE_NOR_DELETABLE,
  EXPENSE_NOT_FOUND,
  EXPENSE_REPORT_NOT_FOUND,
  EXPENSE_REPORT_SUBMITTED,
  EXPENSE_REQUIRED,
  EXPENSE_SAVED_TO_DRAFT,
  EXPENSE_REPORT_UPDATED_SUCCESSFULLY,
  INVALID_EXPENSE_CATEGORY,
  INVALID_REPORT_STATUS,
  REPORT_NOT_LINKED_TO_EXPENSE,
} from '../constants/expense-report.constant';
import {
  PolicyCheckStatusEnum,
  ReportApprovalStatusEnum,
  ReportStatusEnum,
} from '@app/common/enums';
import { NotificationService } from '@app/common/notifications/services/notification.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ReportEvent } from '../../policy/enums/policy.enum';
import { report } from 'process';
import { PolicyEvaluationService } from '../../policy/services/policy-evaluation.service';
import { PolicyViolationException } from '@app/common/exceptions/policy-violation.exception';

@Injectable()
export class ExpenseService {
  private readonly logger = new Logger(ExpenseService.name);
  constructor(
    private readonly expenseRepository: ExpenseRepository,
    private readonly httpService: HttpService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly notificationService: NotificationService,
    private eventEmitter: EventEmitter2,
    private readonly policyEvaluationService: PolicyEvaluationService,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  create(createExpenseDto: CreateExpenseDto, currentUser: User) {
    this.notificationService.notifyUser(currentUser.userId, createExpenseDto);
    return 'This action adds a new expense';
  }

  async createManualExpenseReport(
    currentUser: User,
    dto: CreateExpenseReportDto,
  ) {
    const { reportTitle, expenses, status } = dto;
    return this.entityManager.transaction(async (manager) => {
      const createdExpenses: Expense[] = [];
      // create expense report
      const allowedStauses = [
        ReportStatusEnum.DRAFT,
        ReportStatusEnum.PENDING_POLICY_CHECK,
      ];

      if (expenses.length < 1) throw new BadRequestException(EXPENSE_REQUIRED);

      if (status && !allowedStauses.includes(status))
        throw new BadRequestException(INVALID_REPORT_STATUS);

      const expenseReport = manager.create(ExpenseReport, {
        reportTitle: reportTitle,
        status: status || ReportStatusEnum.DRAFT,
      });
      expenseReport.company = currentUser.company;
      expenseReport.reporter = currentUser;
      const savedReport = await manager.save(ExpenseReport, expenseReport);
      // created expenses under the report
      for (const expenseDto of expenses) {
        const expense = manager.create(Expense, { ...expenseDto });

        if (expenseDto.receiptImage) {
          const file = Buffer.from(expenseDto.receiptImage, 'base64');
          const uploadResult = await this.cloudinaryService.uploadBuffer(file);
          expense.receiptUrl = uploadResult.secure_url;
          expense.receiptMimeType = `${uploadResult.resource_type}/${uploadResult.format}`;
        }

        const category = await manager.findOne(ExpenseCategory, {
          where: {
            categoryId: expenseDto.expenseCategoryId,
            company: { companyId: currentUser.company.companyId },
          },
          relations: ['policies'],
        });

        if (!category) throw new BadRequestException(INVALID_EXPENSE_CATEGORY);

        if (!category.policies || category.policies.length < 1) {
          throw new BadRequestException(
            `No policies associated with the expense category ${category.name}`,
          );
        }

        expense.category = category;

        expense.report = savedReport;
        expense.company = currentUser.company;
        expense.incuredBy = currentUser;

        const savedExpense = await manager.save(Expense, expense);
        createdExpenses.push(savedExpense);
      }

      if (savedReport.status === ReportStatusEnum.PENDING_POLICY_CHECK) {
        // reload the report with expenses and their categories and policies for policy evaluation
        const reportToEvaluate = await manager.findOne(ExpenseReport, {
          where: { reportId: savedReport.reportId },
          relations: [
            'expenses',
            'expenses.category',
            'expenses.category.policies',
            'reporter',
            'reporter.department',
            'reporter.companyRole',
            'reporter.villetoRole',
          ],
        });

        if (!reportToEvaluate)
          throw new NotFoundException(EXPENSE_REPORT_NOT_FOUND);
        const policyEvaluationResult =
          await this.policyEvaluationService.evaluateReportAgainstPolicies(
            reportToEvaluate,
          );

        if (!policyEvaluationResult.isCompliant) {
          await manager.update(ExpenseReport, savedReport.reportId, {
            status: ReportStatusEnum.REJECTED,
            policyStatus: PolicyCheckStatusEnum.FAILED,
          });
          this.eventEmitter.emit(ReportEvent.EXPENSE_REPORT_CREATED, {
            reportId: savedReport.reportId,
            companyId: currentUser.company.companyId,
            reporterId: currentUser.userId,
            violations: policyEvaluationResult.violations,
          });
          throw new PolicyViolationException(
            'Report rejected',
            policyEvaluationResult,
          );
        }
        // update report status to submitted if compliant
        await manager.update(ExpenseReport, savedReport.reportId, {
          status: ReportStatusEnum.SUBMITTED,
          policyStatus: PolicyCheckStatusEnum.PASSED,
          approvalStatus: ReportApprovalStatusEnum.PENDING_APPROVAL,
        });
        this.eventEmitter.emit(ReportEvent.EXPENSE_REPORT_CREATED, {
          reportId: savedReport.reportId,
          companyId: currentUser.company.companyId,
          reporterId: currentUser.userId,
        });
        return EXPENSE_REPORT_SUBMITTED;
      }
      return EXPENSE_SAVED_TO_DRAFT;
    });
  }

  allExpenses(critaria: FindManyOptions<Expense>) {
    return this.expenseRepository.findAll(critaria);
  }

  fetchExpenseDetail(criteria: FindOneOptions<Expense>) {
    return this.expenseRepository.findOne(criteria);
  }

  async update(
    currentUser: User,
    reportId: string,
    expenseId: string,
    updateExpenseDto: UpdateExpenseDto,
  ) {
    const { receiptImage, expenseCategoryId, ...restDto } = updateExpenseDto;
    return this.entityManager.transaction(async (manager) => {
      const expense = await manager.findOne(Expense, {
        where: {
          expenseId: expenseId,
          incuredBy: { userId: currentUser.userId },
          company: { companyId: currentUser.company.companyId },
        },
        relations: ['report'],
      });

      if (!expense) throw new NotFoundException(EXPENSE_NOT_FOUND);

      if (expense.report && expense.report.reportId !== reportId)
        throw new BadRequestException(REPORT_NOT_LINKED_TO_EXPENSE);

      if (expense.report && expense.report.status !== ReportStatusEnum.DRAFT) {
        throw new BadRequestException(EXPENSE_NOT_EDITABLE_NOR_DELETABLE);
      }

      if (expenseCategoryId) {
        const category = await manager.findOne(ExpenseCategory, {
          where: {
            categoryId: expenseCategoryId,
            company: { companyId: currentUser.company.companyId },
          },
        });

        if (!category) throw new BadRequestException(INVALID_EXPENSE_CATEGORY);

        expense.category = category;
      }

      if (receiptImage) {
        const file = Buffer.from(receiptImage, 'base64');
        const uploadResult = await this.cloudinaryService.uploadBuffer(file);
        expense.receiptUrl = uploadResult.secure_url;
        expense.receiptMimeType = `${uploadResult.resource_type}/${uploadResult.format}`;
      }

      Object.assign(expense, { ...restDto });

      await manager.save(Expense, expense);

      const totalExpenseCount = await manager.count(Expense, {
        where: {
          report: { reportId: reportId },
        },
      });

      const expenseWithImageCount = await manager.count(Expense, {
        where: {
          report: { reportId: reportId },
          receiptUrl: Not(IsNull()),
        },
      });

      if (expenseWithImageCount === totalExpenseCount) {
        await manager.update(ExpenseReport, reportId, {
          status: ReportStatusEnum.PENDING_POLICY_CHECK,
        });
      } else {
        await manager.update(ExpenseReport, reportId, {
          status: ReportStatusEnum.DRAFT,
        });
      }

      return EXPENSE_REPORT_UPDATED_SUCCESSFULLY;
    });
  }

  async remove(criteria: FindOneOptions<Expense>) {
    return this.entityManager.transaction(async (manager) => {
      const expense = await manager.findOne(Expense, {
        where: criteria.where,
        relations: ['report'],
      });

      const report = expense?.report;

      if (!expense) throw new NotFoundException(EXPENSE_NOT_FOUND);

      if (!report) throw new BadRequestException(EXPENSE_REPORT_NOT_FOUND);

      if (report.status !== ReportStatusEnum.DRAFT) {
        throw new BadRequestException(EXPENSE_NOT_EDITABLE_NOR_DELETABLE);
      }

      await manager.delete(Expense, expense.expenseId);

      const totalExpenseCount = await manager.count(Expense, {
        where: {
          report: { reportId: report.reportId },
        },
      });
      if (totalExpenseCount < 1) {
        // delete the report if no expenses are left
        await manager.delete(ExpenseReport, report.reportId);
      }
      return EXPENSE_DELETED_SUCCESSFULLY;
    });
  }
}
