export enum ReportEvent {
  EXPENSE_REPORT_CREATED = 'expense.report.created',
  EXPENSE_REPORT_POLICY_VIOLATION = 'expense.report.policy_violation',
  EXPENSE_REPORT_APPROVED = 'expense.report.approved',
  EXPENSE_REPORT_REJECTED = 'expense.report.rejected',
  EXPENSE_REPORT_CANCELLED = 'expense.report.cancelled',
  EXPENSE_REPORT_SUBMITTED = 'expense.report.submitted',
  EXPENSE_REPORT_PAID = 'expense.report.paid',
}

export enum ViolationType {
  POLICY_VIOLATION = 'policy_violation',
  FRAUDULENT_ACTIVITY = 'fraudulent_activity',
  OTHER = 'other',
}

export enum ViolationSeverity {
  CRITICAL = 'critical',
  WARNING = 'warning',
  INFO = 'info',
}
