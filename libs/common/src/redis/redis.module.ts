// redis.module.ts
import {
  Global,
  Module,
  Injectable,
  Inject,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';
import { REDIS_CLIENT } from '../constants';

const logger = new Logger('RedisModule');

type RedisExtended = RedisClientType & {
  __pingTimer?: NodeJS.Timeout;
  __cleanup?: () => Promise<void>;
};

@Injectable()
export class RedisService implements OnModuleDestroy {
  constructor(@Inject(REDIS_CLIENT) private readonly client: RedisExtended) {}

  getClient(): RedisExtended {
    return this.client;
  }

  async onModuleDestroy() {
    try {
      if (this.client.__pingTimer) clearInterval(this.client.__pingTimer);
      if (this.client.isOpen) {
        await this.client.destroy();
        logger.log('Redis client disconnected (onModuleDestroy)');
      } else {
        logger.log('Redis client was already closed');
      }
    } catch (err) {
      logger.warn(
        'Error during Redis cleanup (onModuleDestroy): ' +
          (err as Error).message,
      );
    }
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: async (): Promise<RedisExtended> => {
        const isProd = process.env.NODE_ENV === 'production';
        const url = isProd ? process.env.REDIS_URL : 'redis://redis:6379';
        // : 'redis://default:password1@host.docker.internal:6379';
        const password = isProd ? process.env.REDIS_PASSWORD : 'password1';
        const pingInterval = Number(
          process.env.REDIS_PING_INTERVAL_MS ?? 30_000,
        );

        const client: RedisExtended = createClient({
          url,
          username: 'default',
          password,
          socket: {
            reconnectStrategy: (retries: number) => {
              const base = Math.min(100 + retries * 100, 2000);
              const jitter = Math.floor(Math.random() * 100);
              return base + jitter;
            },
            connectTimeout: 10_000,
            keepAlive: true,
          },
        }) as RedisExtended;

        // attach error + lifecycle handlers BEFORE connect()
        client.on('error', (err: Error) => {
          logger.error(`Redis error: ${err.message}`, err?.stack);
        });
        client.on('connect', () => logger.log('Redis connecting...'));
        client.on('ready', () => logger.log('Redis ready'));
        client.on('end', () => logger.warn('Redis connection ended'));
        // @ts-ignore
        client.on('reconnecting', () => logger.warn('Redis reconnecting'));

        try {
          await client.connect();
          logger.log('Connected to Redis');
        } catch (err) {
          logger.error(
            'Initial Redis connection failed: ' +
              ((err as Error).message ?? err),
          );
          // do NOT throw here in dev with HMR; let reconnect attempt continue
        }

        // periodic ping to keep idle TCP NAT/load-balancers happy
        const pingTimer = setInterval(async () => {
          try {
            if (client.isOpen) await client.ping();
          } catch (e) {
            logger.warn('Redis ping failed: ' + ((e as Error).message ?? e));
          }
        }, pingInterval);

        client.__pingTimer = pingTimer;

        // expose cleanup helper as well (optional)
        client.__cleanup = async () => {
          try {
            if (client.__pingTimer) clearInterval(client.__pingTimer);
            if (client.isOpen) await client.disconnect();
            logger.log('Redis client disconnected (manual cleanup)');
          } catch (e) {
            logger.warn(
              'Error during Redis manual cleanup: ' +
                ((e as Error).message ?? e),
            );
          }
        };

        return client;
      },
    },
    RedisService,
  ],
  exports: [REDIS_CLIENT, RedisService],
})
export class RedisModule {}
