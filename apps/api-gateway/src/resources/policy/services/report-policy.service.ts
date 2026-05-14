import { ExpenseReport } from '@app/common/entities/report.entity';
import { NotificationService } from '@app/common/notifications/services/notification.service';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';

export class ReportPolicyService {
  constructor(
    @InjectEntityManager() private entityManager: EntityManager,
    private readonly notificationSevice: NotificationService,
  ) {}

  async evaluatePolicy(report: ExpenseReport): Promise<boolean> {
    return false;
  }
}
