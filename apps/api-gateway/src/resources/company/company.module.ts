import { Module } from '@nestjs/common';
import { CompanyController } from './controllers/company.controller';
import { DatabaseModule } from '@app/common/database/database.module';
import { Company, Department } from '@app/common/entities';
import { CompanyRepository } from './repositories/company.repository';
import { UsersModule } from '../users/users.module';
import { CompanyService } from './services/company.service';
import { DepartmentController } from './controllers/department.controller';
import { DepartmentRepository } from './repositories/department.repository';
import { DepartmentService } from './services/department.service';
import { ImportService } from './services/import.service';
import { ExpenseModule } from '../expense/expense.module';
import { CloudinaryModule } from '@app/common/cloudinary/cloudinary.module';

@Module({
  imports: [
    DatabaseModule.forFeature([Company, Department]),
    UsersModule,
    ExpenseModule,
    CloudinaryModule,
  ],
  controllers: [CompanyController, DepartmentController],
  providers: [
    CompanyService,
    CompanyRepository,
    DepartmentService,
    DepartmentRepository,
    ImportService,
  ],
  exports: [CompanyService, CompanyRepository],
})
export class CompanyModule {}
