export enum StatusEnum {
  ACTIVE = 'Active',
  IN_ACTIVE = 'Inactive',
}

export enum ReportStatusEnum {
  DRAFT = 'draft',
  PENDING_POLICY_CHECK = 'pending_policy_check',
  RETURNED_FOR_REVIEW = 'returned_for_review',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PAID = 'paid',
}

export enum PolicyCheckStatusEnum {
  NOT_EVALUATED = 'not_evaluated',
  PASSED = 'passed',
  FAILED = 'failed',
  WARNING = 'warning',
  OVERRIDDEN = 'overridden',
}

export enum ReportApprovalStatusEnum {
  NOT_STARTED = 'not_started',
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum PaymentStatusEnum {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum ReimbursementStatusEnum {
  REQUESTED = 'requested',
  PROCESSING = 'processing',
  PAID = 'paid',
}
