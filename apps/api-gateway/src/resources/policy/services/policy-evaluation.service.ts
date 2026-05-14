import { Expense, Policy, User } from '@app/common/entities';
import { ExpenseReport } from '@app/common/entities/report.entity';
import { ReportStatusEnum, SpendLimitPeriodEnum } from '@app/common/enums';
import { PolicyViolationException } from '@app/common/exceptions/policy-violation.exception';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { Between, EntityManager, Not } from 'typeorm';
import {
  ExpenseViolationDetail,
  ReportPolicyViolationResult,
  RuleViolation,
  ScopeViolation,
  Violation,
} from '@app/common/dto/policy-violation.dto';
import { PolicyRule } from '@app/common/dto/policy.dto';

@Injectable()
export class PolicyEvaluationService {
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  /**
   * Main method: Evaluate entire report against all applicable policies
   * Throws PolicyViolationException if any violations are found
   */
  async evaluateReportAgainstPolicies(
    report: ExpenseReport,
  ): Promise<ReportPolicyViolationResult> {
    const violations: ExpenseViolationDetail[] = [];

    // Ensure expenses are loaded
    if (!report.expenses || report.expenses.length === 0) {
      return {
        isCompliant: true,
        reportId: report.reportId,
        violations: [],
      };
    }

    // Evaluate each expense against its category's policies
    for (const expense of report.expenses) {
      const expenseViolations = await this.evaluateExpenseAgainstPolicies(
        expense,
        report.reporter,
      );

      if (expenseViolations && !expenseViolations.isCompliant) {
        violations.push(expenseViolations);
      }
    }

    // ✅ THROW exception if violations found
    if (violations.length > 0) {
      const policyViolationREsult: ReportPolicyViolationResult = {
        reportId: report.reportId,
        isCompliant: false,
        violations,
      };
      return policyViolationREsult;
    }

    // Only return success if no violations
    return {
      reportId: report.reportId,
      isCompliant: true,
      violations: [],
    };
  }
  /**
   * Evaluate a single expense against all policies attached to its category
   * Returns aggregated violations for this expense if any exist
   */
  async evaluateExpenseAgainstPolicies(
    expense: Expense,
    reporter: User,
  ): Promise<ExpenseViolationDetail> {
    // Get policies for this expense's category
    const categoryPolicies = await this.entityManager
      .createQueryBuilder(Policy, 'policy')
      .leftJoinAndSelect(
        'policy.expenseCategories',
        'category',
        'category.categoryId = :categoryId',
        { categoryId: expense.category?.categoryId },
      )
      .where('policy.status = :status', { status: 'Active' })
      .getMany();

    if (!categoryPolicies || categoryPolicies.length === 0) {
      return {
        isCompliant: true,
        expense: expense.expenseId,
        violations: [],
        categoryName: expense.category?.name || 'Uncategorized',
        expenseAmount: expense.amount,
        reportId: expense.report?.reportId,
      };
    }

    const expenseViolations: Array<Violation> = [];

    // Check each policy
    for (const policy of categoryPolicies) {
      // 1. Check scope violations
      const scopeViolation = await this.checkPolicyScopeViolations(
        expense,
        reporter,
        policy,
      );
      if (scopeViolation.violated) {
        expenseViolations.push({
          type: 'POLICY_SCOPE',
          message: scopeViolation.message || 'User does not match policy scope',
        });
      }

      // // 2. Check spend limit violations
      // const spendViolation = await this.checkSpendLimitViolations(
      //   expense,
      //   policy,
      // );
      // if (spendViolation.violated) {
      //   expenseViolations.push({
      //     type: 'SPEND_LIMIT',
      //     period: spendViolation.period,
      //     limit: spendViolation.limit,
      //     currentSpend: spendViolation.currentSpend,
      //     message: spendViolation.message || 'Spend limit exceeded',
      //   });
      // }

      // 2. Check policy rule violations
      const ruleViolation = await this.checkPolicyRuleViolations(
        expense,
        policy,
      );
      if (ruleViolation.violated) {
        expenseViolations.push({
          type: 'POLICY_RULE',
          message: ruleViolation.message || 'Policy rule violation',
        });
      }
    }

    // Return aggregated violations if any exist
    if (expenseViolations.length > 0) {
      return {
        expense: expense.expenseId,
        violations: expenseViolations.flat(),
        categoryName: expense.category?.name || 'Uncategorized',
        expenseAmount: expense.amount,
        isCompliant: false,
        reportId: expense.report?.reportId,
      };
    }

    return {
      isCompliant: true,
      expense: expense.expenseId,
      violations: [],
      categoryName: expense.category?.name || 'Uncategorized',
      expenseAmount: expense.amount,
      reportId: expense.report?.reportId,
    };
  }

  /**
   * Check if expense exceeds spend limits for the policy period (daily/weekly/monthly)
   */
  async checkSpendLimitViolations(
    expense: Expense,
    policy: Policy,
  ): Promise<Violation> {
    // Skip if policy doesn't have spend limit
    if (!policy.spendLimit || policy.spendLimit <= 0) {
      return { violated: false };
    }

    const period = policy.spendLimitPeriod;
    const userId = expense.incuredBy?.userId;

    if (!userId) {
      return { violated: false };
    }

    // Calculate date range based on period
    const dateRange = this.getDateRangeForPeriod(expense.createdAt, period);

    // Find all expenses for the user in this period with same category and not in draft status
    const userExpensesInPeriod = await this.entityManager.find(Expense, {
      where: {
        incuredBy: { userId },
        category: { categoryId: expense.category?.categoryId },
        report: { status: Not(ReportStatusEnum.DRAFT) },
        createdAt: Between(dateRange.startDate, dateRange.endDate),
      },
    });

    // Calculate total including the current expense
    const totalSpend =
      userExpensesInPeriod.reduce((sum, exp) => sum + Number(exp.amount), 0) +
      Number(expense.amount);

    // Check if limit exceeded
    if (totalSpend > Number(policy.spendLimit)) {
      return {
        violated: true,
        message: `${period.toUpperCase()} spend limit of $${policy.spendLimit} exceeded. Current total: $${totalSpend.toFixed(2)}`,
        limit: Number(policy.spendLimit),
        currentSpend: totalSpend,
        period: period as SpendLimitPeriodEnum,
      };
    }

    return { violated: false };
  }

  /**
   * Check if user belongs to the policy scope (department/role restrictions)
   */
  async checkPolicyScopeViolations(
    expense: Expense,
    user: User,
    policy: Policy,
  ): Promise<ScopeViolation> {
    if (!policy.scope) {
      return { violated: false }; // No scope restrictions
    }

    const userDepartmentId = user.department?.departmentId || null;
    const userRoleId = user.companyRole?.roleId || null;

    // If departments are specified, user must be in one of them (if policy has department restriction)
    if (policy.scope.departments && policy.scope.departments.length > 0) {
      if (user.villetoRole.name === 'CONTROLLING_OFFICER') {
        return { violated: false }; // Controlling officers are exempt from department restrictions
      }
      if (
        !userDepartmentId ||
        !policy.scope.departments.includes(userDepartmentId)
      ) {
        return {
          violated: true,
          message: `User's department (${userDepartmentId || 'none'}) is not in the allowed departments for this policy.`,
        };
      }
    }

    // If roles are specified, user must have one of them
    if (policy.scope.userRoles && policy.scope.userRoles.length > 0) {
      if (!userRoleId || !policy.scope.userRoles.includes(userRoleId)) {
        return {
          violated: true,
          message: `User's role (${userRoleId || 'none'}) is not in the allowed roles for this policy.`,
        };
      }
    }

    return { violated: false };
  }

  /**
   * Check if expense violates any custom policy rules
   * Rules are defined in policy.rules array and can have different types
   */
  async checkPolicyRuleViolations(
    expense: Expense,
    policy: Policy,
  ): Promise<RuleViolation> {
    if (!policy.rules || policy.rules.length === 0) {
      return { violated: false }; // No rules to check
    }

    // Iterate through each rule
    for (const rule of policy.rules) {
      const ruleViolation = await this.evaluateRule(expense, rule);
      if (ruleViolation.violated) {
        return ruleViolation;
      }
    }

    return { violated: false };
  }

  /**
   * Helper method to evaluate individual policy rules
   * Can be extended to support different rule types
   */
  private async evaluateRule(
    expense: Expense,
    rule: PolicyRule,
  ): Promise<RuleViolation> {
    // This is where you implement specific rule types
    // For example: spend_limit, approval_required, vendor_whitelist, etc.

    if (rule.type === 'spend_limit') {
      // Custom spend limit rule (different from policy spend limit)
      const period = rule.timeUnit as SpendLimitPeriodEnum;
      const userId = expense.incuredBy?.userId;

      // Calculate date range based on period
      const dateRange = this.getDateRangeForPeriod(expense.createdAt, period);
      // Find all expenses for the user in this period with same category
      const userExpensesInPeriod = await this.entityManager.find(Expense, {
        where: {
          incuredBy: { userId },
          category: { categoryId: expense.category?.categoryId },
          report: { status: Not(ReportStatusEnum.DRAFT) },
          createdAt: Between(dateRange.startDate, dateRange.endDate),
        },
      });

      // Calculate total/commulative spend including the current expense
      const totalSpend =
        userExpensesInPeriod.reduce((sum, exp) => sum + Number(exp.amount), 0) +
        Number(expense.amount);

      // check if total spend exceeds the rule limit
      if (totalSpend > (rule.amount || 0)) {
        return {
          violated: true,
          message: `${period?.toUpperCase()} spend limit of ${rule.amount} ${rule.currency || ''} exceeded. Current total: ${totalSpend}`,
          rule,
        };
      }
    }

    if (rule.type === 'receipt_requirement') {
      // Check if receipt is required above certain amount
      if (
        expense.amount >= (rule.receiptAmountThreshold || 0) &&
        !expense.receiptUrl
      ) {
        return {
          violated: true,
          message: `Receipt required for expenses >= ${rule.amount} ${rule.currency || ''}`,
          rule,
        };
      }
    }

    // Add more rule types as needed
    // if (rule.type === 'vendor_whitelist') { ... }
    // if (rule.type === 'approval_required') { ... }

    return { violated: false };
  }

  /**
   * Helper method to calculate date range based on spend limit period
   */
  private getDateRangeForPeriod(
    expenseDate: Date,
    period: SpendLimitPeriodEnum | string,
  ): {
    startDate: Date;
    endDate: Date;
  } {
    const date = new Date(expenseDate);
    date.setHours(0, 0, 0, 0);

    let startDate: Date;
    let endDate: Date;

    if (period === SpendLimitPeriodEnum.DAILY) {
      // Same day
      startDate = new Date(date);
      endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
    } else if (period === SpendLimitPeriodEnum.WEEKLY) {
      // Monday to Sunday of the same week
      const dayOfWeek = date.getDay();
      const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Adjust for Monday start

      startDate = new Date(date);
      startDate.setDate(date.getDate() - daysToMonday);
      startDate.setHours(0, 0, 0, 0);

      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 6);
      endDate.setHours(23, 59, 59, 999);
    } else if (period === SpendLimitPeriodEnum.MONTHLY) {
      // First to last day of the month
      startDate = new Date(date.getFullYear(), date.getMonth(), 1);
      startDate.setHours(0, 0, 0, 0);

      endDate = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      endDate.setHours(23, 59, 59, 999);
    } else {
      // Default to daily
      startDate = new Date(date);
      endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
    }

    return { startDate, endDate };
  }
}
