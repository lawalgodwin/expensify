import { Module } from '@nestjs/common';
import { ExpenseController } from './controllers/expense.controller';
import { ExpenseService } from './services/expense.service';
import { DatabaseModule } from '@app/common/database/database.module';
import { Expense } from '@app/common/entities';
import { ExpenseRepository } from './repositories/expense.repository';
import { CloudinaryModule } from '@app/common/cloudinary/cloudinary.module';
import { ReportService } from './services/report.service';
import { ExpenseReportRepository } from './repositories/report.repository';
import { ExpenseReport } from '@app/common/entities/report.entity';
import { NotificationsModule } from '@app/common/notifications/notifications.module';
import { PolicyModule } from '../policy/policy.module';

@Module({
  imports: [
    DatabaseModule.forFeature([Expense, ExpenseReport]),
    CloudinaryModule,
    NotificationsModule,
    PolicyModule,
  ],
  controllers: [ExpenseController],
  providers: [
    ExpenseService,
    ExpenseRepository,
    ReportService,
    ExpenseReportRepository,
  ],

  exports: [ReportService],
})
export class ExpenseModule {}
