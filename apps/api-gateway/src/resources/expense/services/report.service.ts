import { ExpenseReport } from '@app/common/entities/report.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, FindManyOptions, FindOneOptions } from 'typeorm';
import { ExpenseReportRepository } from '../repositories/report.repository';
import {
  EXPENSE_NOT_EDITABLE_NOR_DELETABLE,
  EXPENSE_NOT_FOUND,
  EXPENSE_REPORT_DELETED_SUCCESSFULLY,
  EXPENSE_REPORT_NOT_FOUND,
  EXPENSE_REPORT_SUBMITTED,
  EXPENSE_REPORT_UPDATED_SUCCESSFULLY,
  INVALID_EXPENSE_CATEGORY,
  INVALID_REPORT_STATUS,
  REPORT_NOT_LINKED_TO_EXPENSE,
} from '../constants/expense-report.constant';
import { InjectEntityManager } from '@nestjs/typeorm';
import { Expense, ExpenseCategory } from '@app/common/entities';
import { ReportStatusEnum } from '@app/common/enums';
import { NotificationService } from '@app/common/notifications/services/notification.service';
import {
  CreateExpenseReportDto,
  ManualExpenseCreateDto,
} from '../dto/create-expense.dto';
import {
  ReportExpensesUpdateType,
  ReportExpensesUpdateDto,
  ReportUpdateDto,
} from '../dto/update-expense.dto';
import { CloudinaryService } from '@app/common/cloudinary/cloudinary.service';
import { ExpenseService } from './expense.service';

@Injectable()
export class ReportService {
  constructor(
    private readonly expenseReportRepository: ExpenseReportRepository,
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly notificationService: NotificationService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly expenseService: ExpenseService,
  ) {}

  async fetchExpenseReorts(criteria: FindManyOptions<ExpenseReport>) {
    const { data: fetchedReports, meta } =
      await this.expenseReportRepository.findAll(criteria);

    const data: Record<string, any>[] = [];

    for (const report of fetchedReports) {
      const expenses = report.expenses ?? [];
      const totalAmount = expenses.reduce(
        (acc, expense) => acc + Number(expense.amount ?? 0),
        0,
      );

      const costCenter = report.reporter?.department?.departmentName || '';
      const { expenses: _expenses, reporter, ...restResult } = report;
      // safe reportedBy: handle reporter === null and undefined names
      const firstName = report.reporter?.firstName ?? '';
      const lastName = report.reporter?.lastName ?? '';
      const reportedBy =
        firstName || lastName ? `${firstName} ${lastName}`.trim() : '';
      data.push({
        ...restResult,
        costCenter,
        reportedBy,
        totalAmount: parseFloat(Number(totalAmount).toFixed(2)),
      });
    }

    return { data, meta };
  }

  async fetchExpenseReportById(critaria: FindManyOptions<ExpenseReport>) {
    const report = await this.expenseReportRepository.findOne({
      where: critaria.where,
      relations: ['expenses', 'reporter', 'reporter.department'],
    });

    if (!report) throw new NotFoundException(EXPENSE_REPORT_NOT_FOUND);
    let { reporter, expenses, ...restResult } = report;

    expenses = await Promise.all(
      expenses.map(async (expense) => {
        const existingExpense = await this.entityManager.findOne(Expense, {
          where: { expenseId: expense.expenseId },
          relations: ['category'],
        });
        const expenseCategory =
          existingExpense?.category?.name || 'Uncategorized';
        return { ...expense, categoryName: expenseCategory };
      }),
    );

    const reportedBy = `${reporter.firstName} ${reporter.lastName}`;

    this.notificationService.notifyUser(reporter.userId, report);

    return { ...restResult, reporter: reportedBy, expenses };
  }

  async editExpenseReport(
    critaria: FindOneOptions<ExpenseReport>,
    dto: ReportUpdateDto,
  ) {
    return this.entityManager.transaction(async (manager) => {
      const { reportTitle, expenses, status } = dto;

      const report = await manager.findOne(ExpenseReport, {
        where: critaria.where,
        // relations: { reporter: true, company: true },
        relations: ['reporter', 'company', 'reporter.company'],
      });

      if (!report) throw new NotFoundException(EXPENSE_REPORT_NOT_FOUND);

      const allowedStauses = [
        ReportStatusEnum.DRAFT,
        ReportStatusEnum.PENDING_POLICY_CHECK,
      ];

      if (status && !allowedStauses.includes(status))
        throw new BadRequestException(INVALID_REPORT_STATUS);

      report.reportTitle = reportTitle || report.reportTitle;
      report.status = status ? status : report.status;

      if (expenses && expenses.length > 0) {
        for (const expenseDto of expenses) {
          if (expenseDto.expenseId) {
            const { expenseId, ...expenseUpdateDto } = expenseDto;
            const reporter = report.reporter;
            await this.expenseService.update(
              reporter,
              report.reportId,
              expenseId,
              expenseUpdateDto,
            );
          } else {
            const { receiptImage, expenseCategoryId } = expenseDto;

            const newExpense = manager.create(Expense, expenseDto);

            if (receiptImage) {
              const file = Buffer.from(expenseDto.receiptImage, 'base64');
              const uploadResult =
                await this.cloudinaryService.uploadBuffer(file);
              newExpense.receiptUrl = uploadResult.secure_url;
              newExpense.receiptMimeType = `${uploadResult.resource_type}/${uploadResult.format}`;
            }
            const category = expenseCategoryId
              ? await manager.findOne(ExpenseCategory, {
                  where: {
                    categoryId: expenseDto.expenseCategoryId,
                    company: { companyId: report.company.companyId },
                  },
                })
              : null;

            if (!category)
              throw new BadRequestException(INVALID_EXPENSE_CATEGORY);

            newExpense.category = category;
            newExpense.report = report;
            newExpense.company = report.company;
            newExpense.incuredBy = report.reporter;

            await manager.save(newExpense);
          }
        }
      }
      report.updatedAt = new Date();

      await manager.save(report);
      return { message: EXPENSE_REPORT_UPDATED_SUCCESSFULLY };
    });
  }

  async deleteExpenseReport(critaria: FindOneOptions<ExpenseReport>) {
    const report = await this.expenseReportRepository.findOne(critaria);

    if (!report) throw new NotFoundException(EXPENSE_REPORT_NOT_FOUND);

    if (report.status !== ReportStatusEnum.DRAFT)
      throw new BadRequestException(EXPENSE_NOT_EDITABLE_NOR_DELETABLE);

    await this.expenseReportRepository.delete({ reportId: report.reportId });

    return { message: EXPENSE_REPORT_DELETED_SUCCESSFULLY };
  }

  async fetchAllExpenseReports(criteria: FindManyOptions<ExpenseReport>) {
    return this.expenseReportRepository.findAll(criteria);
  }
}
