import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './resources/users/users.module';
import { CompanyModule } from './resources/company/company.module';
import { OnboardingModule } from './resources/onboarding/onboarding.module';
import { ConfigModule } from '@app/common/config/config.module';
import { DatabaseModule } from '@app/common/database/database.module';
import { AuthModule } from './auth/auth.module';
import { PassportModule } from '@nestjs/passport';
import { ExpenseModule } from './resources/expense/expense.module';
import { HttpMoule } from '@app/common/http/http.module';
import { NotificationsModule } from '@app/common/notifications/notifications.module';
import { NotificationController } from '@app/common/notifications/controllers/notification.controller';
import { PolicyModule } from './resources/policy/policy.module';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [
    DatabaseModule,
    PassportModule,
    UsersModule,
    ConfigModule,
    CompanyModule,
    OnboardingModule,
    AuthModule,
    ExpenseModule,
    HttpMoule,
    NotificationsModule,
    PolicyModule,
    EventEmitterModule.forRoot(),
  ],
  controllers: [AppController, NotificationController],
  providers: [AppService],
})
export class AppModule {}
