import { BadRequestException } from '@nestjs/common';
import {
  ExpenseViolationDetail,
  ReportPolicyViolationResult,
} from '../dto/policy-violation.dto';

export class PolicyViolationException extends BadRequestException {
  constructor(
    message: string | ExpenseViolationDetail[],
    violationResults: ReportPolicyViolationResult,
  ) {
    super({
      statusCode: 400,
      message: Array.isArray(message) ? message : [message],
      cause: violationResults.violations,
      error: 'Policy Violation',
    });
  }
}
