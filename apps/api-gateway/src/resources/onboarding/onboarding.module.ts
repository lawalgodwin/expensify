import { Module } from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import { OnboardingController } from './onboarding.controller';
import { OnboardingRepository } from './repositories/onboarding.repository';
import { DatabaseModule } from '@app/common/database/database.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { WORKER_SERVICE } from '@app/common/constants';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule } from '@app/common/config/config.module';
import { ConfigService } from '@nestjs/config';
import { Onboarding } from '@app/common/entities/onboarding.entity';
import { CompanyModule } from '../company/company.module';
import { UsersModule } from '../users/users.module';
import { CloudinaryModule } from '@app/common/cloudinary/cloudinary.module';
import { AuthModule } from '../../auth/auth.module';

@Module({
  imports: [
    DatabaseModule.forFeature([Onboarding]),
    CloudinaryModule,
    CompanyModule,
    UsersModule,
    AuthModule,
    ClientsModule.registerAsync([
      {
        imports: [ConfigModule],
        name: WORKER_SERVICE,
        useFactory: async (configService: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: configService.getOrThrow('WORKER_HOST') || 'worker',
            port: Number(configService.get<number>('WORKER_PORT') || 3001),
          },
        }),
        inject: [ConfigService],
      },
    ]),
  ],
  controllers: [OnboardingController],
  providers: [OnboardingService, OnboardingRepository],
})
export class OnboardingModule {}
