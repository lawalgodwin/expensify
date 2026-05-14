import { SpendLimitPeriodEnum } from '../enums';

// export class ViolationData {
//   violationType!: 'SPEND_LIMIT' | 'POLICY_RULE' | 'POLICY_SCOPE';
//   period!: 'DAILY' | 'WEEKLY' | 'MONTHLY';
//   severity!: string;
//   message!: string;
//   policy!: string;
//   limit?: number;
//   currentSpend?: number;
// }

export type Violation = {
  type?: 'SPEND_LIMIT' | 'POLICY_RULE' | 'POLICY_SCOPE';
  violated?: boolean;
  period?: SpendLimitPeriodEnum;
  limit?: number;
  currentSpend?: number;
  message?: string;
};

export class ReportPolicyViolationResult {
  isCompliant!: boolean;
  reportId!: string;
  violations!: ExpenseViolationDetail[];
}

export class ExpenseViolation extends ReportPolicyViolationResult {
  expenseId!: string;
}

export interface ScopeViolation {
  violated: boolean;
  message?: string;
}

export interface RuleViolation {
  violated: boolean;
  message?: string;
  rule?: any;
}

export interface ExpenseViolationDetail {
  isCompliant: boolean;
  expense: string;
  expenseAmount: number;
  categoryName: string;
  violations: Array<Violation>;
  reportId: string;
}
