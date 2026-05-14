import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ReportEvent } from '../enums/policy.enum';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { ExpenseReport } from '@app/common/entities/report.entity';
import { ReportPolicyService } from '../services/report-policy.service';
import { NotificationService } from '@app/common/notifications/services/notification.service';
import { Notifications } from '@app/common/entities';
import { PolicyCheckStatusEnum } from '@app/common/enums';
import { SSEMessageEventCategory } from '@app/common/notifications/enums/policy.enum';

@Injectable()
export class ExportReportListener {
  constructor(
    @InjectEntityManager() private entityManager: EntityManager,
    private readonly reportPolicyService: ReportPolicyService,
    private readonly notificationService: NotificationService,
  ) {}
  @OnEvent(ReportEvent.EXPENSE_REPORT_CREATED)
  async handleReportCreatedEvent(payload: any) {
    // Add your logic to handle the report creation event here

    let reportCreationNotification: Notifications;
    const { reportId, companyId, reporterId } = payload;
    const report = await this.entityManager.findOne(ExpenseReport, {
      where: {
        company: { companyId },
        reporter: { userId: reporterId },
        reportId,
      },
      relations: ['company', 'reporter'],
    });

    if (!report || report.policyStatus === PolicyCheckStatusEnum.FAILED) {
      console.error(
        `Report with ID ${reportId} not found or has already failed policy checks.`,
      );
      console.log('Payload:', payload);
      await this.notificationService.notifyUser(reporterId, {
        type: SSEMessageEventCategory.REPORT_POLICY_FAILED,
        title: 'Expense Report Policy Failed',
        message: `Your expense report has failed one or more policy checks. Please review the report and make necessary adjustments.`,
        violations: payload.violations || [],
      });
      return;
    }

    reportCreationNotification = this.entityManager.create(Notifications, {
      rececipient: report.reporter,
      company: report.company,
      title: 'Expense Report Policy Failed',
      message: `Your expense report has failed one or more policy checks. Please review the report and make necessary adjustments.`,
    });

    if (report.policyStatus === PolicyCheckStatusEnum.PASSED) {
      await this.notificationService.notifyUser(report.reporter.userId, {
        type: SSEMessageEventCategory.REPORT_POLICY_PASSED,
        title: 'Expense Report Policy Passed',
        message: `Your expense report has passed all policy checks and is ready for further processing.`,
      });
      ((reportCreationNotification.title = 'Expense Report Policy Passed'),
        (reportCreationNotification.message = `Your expense report has passed all policy checks and is ready for further processing.`));
    }
    await this.entityManager.save(reportCreationNotification);
  }
}
