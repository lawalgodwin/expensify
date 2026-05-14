import { Global, Module } from '@nestjs/common';
import { AuthService } from './services/auth.service';
import { AuthController } from './controllers/auth.controller';
import { UsersModule } from '../resources/users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { SessionService } from './services/session.service';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { RedisModule } from '@app/common/redis/redis.module';
import { RoleController } from './controllers/role.controller';
import { RoleService } from './services/role.service';
import {
  CompanyRoleRepository,
  VilletoRoleRepository,
} from './repositories/role.repository';
import { DatabaseModule } from '@app/common/database/database.module';
import { CompanyRole, VilletoRole } from '@app/common/entities';
import { CookieStrategy } from './strategies/cookie.strategy';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule } from '@app/common/config/config.module';
import { WORKER_SERVICE } from '@app/common/constants';

@Global()
@Module({
  imports: [
    DatabaseModule.forFeature([VilletoRole, CompanyRole]),
    UsersModule,
    RedisModule,
    JwtModule.registerAsync({
      global: true,
      useFactory: async (configService: ConfigService) => ({
        secret: configService.getOrThrow('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get('JWT_EXPIRATION_TIME') || '1h',
        },
      }),
      inject: [ConfigService],
    }),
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
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    CookieStrategy,
    SessionService,
    VilletoRoleRepository,
    CompanyRoleRepository,
    RoleService,
  ],
  exports: [AuthService, SessionService, RoleService],
  controllers: [AuthController, RoleController],
})
export class AuthModule {}
