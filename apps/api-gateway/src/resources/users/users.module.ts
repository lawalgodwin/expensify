import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { DatabaseModule } from '@app/common/database/database.module';
import { User } from '@app/common/entities/user.entity';
import { UsersRepository } from './repositories/users.repository';
import { OwnersRepository } from './repositories/owners.repository';
import { Owner } from '@app/common/entities/owners.entity';
import { ControllingOfficer } from '@app/common/entities/controlling-officer.enity';
import { Invitation } from '@app/common/entities';
import { InvitationRepository } from './repositories/invitation.repository';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { WORKER_SERVICE } from '@app/common/constants';
import { ConfigService } from '@nestjs/config';
import { ConfigModule } from '@app/common/config/config.module';

@Module({
  imports: [
    DatabaseModule.forFeature([User, Owner, ControllingOfficer, Invitation]),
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
  controllers: [UsersController],
  providers: [
    UsersService,
    UsersRepository,
    OwnersRepository,
    InvitationRepository,
  ],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
