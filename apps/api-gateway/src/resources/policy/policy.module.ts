import { Module } from '@nestjs/common';
import { PolicyService } from './policy.service';
import { PolicyController } from './policy.controller';
import { PolicyRepository } from './policy.repository';
import { DatabaseModule } from '@app/common/database/database.module';
import { Policy } from '@app/common/entities';
import { ExportReportListener } from './listeners/report.listener';
import { ReportPolicyService } from './services/report-policy.service';
import { NotificationsModule } from '@app/common/notifications/notifications.module';
import { PolicyEvaluationService } from './services/policy-evaluation.service';

@Module({
  imports: [DatabaseModule.forFeature([Policy]), NotificationsModule],
  controllers: [PolicyController],
  providers: [
    PolicyService,
    PolicyRepository,
    ExportReportListener,
    ReportPolicyService,
    PolicyEvaluationService,
  ],
  exports: [PolicyService, PolicyEvaluationService, PolicyRepository],
})
export class PolicyModule {}
