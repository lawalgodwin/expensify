declare const module: any;
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationError } from 'class-validator';
import { ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ValidationException } from '@app/common/exceptions/validation.exception';
import { DatabaseExceptionFilter } from '@app/common/filters/db-exception.filter';
import { FallbackExceptionFilter } from '@app/common/filters/fallback.filter';
import { HttpExceptionFilter } from '@app/common/filters/http-exception.filter';
import { NetworkResponseExceptionFilter } from '@app/common/filters/network-response-exception.filter';
import { ValidationFilter } from '@app/common/filters/validation-exception.filter';
import { NetworkResponseInterceptor } from '@app/common/interceptors/response.interceptor';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { NestExpressApplication } from '@nestjs/platform-express';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '@app/common/constants';

function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): string[] {
  return errors.flatMap((err) => {
    const propertyPath = parent ? `${parent}.${err.property}` : err.property;
    const messages = Object.values(err.constraints || {}).map(
      (msg) => `${propertyPath}: ${msg}`,
    );
    const children = err.children?.length
      ? flattenValidationErrors(err.children, propertyPath)
      : [];
    return [...messages, ...children];
  });
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Increase the JSON payload limit to 5MB
  app.useBodyParser('json', { limit: '5mb' });
  // Also increase the URL-encoded payload limit if needed
  app.useBodyParser('urlencoded', { limit: '5mb', extended: true });
  app.use(helmet());
  app.enableCors({ origin: true, credentials: true });
  app.use(cookieParser());
  app.set('trust proxy', 1);
  app.useGlobalInterceptors(
    new NetworkResponseInterceptor(app.get('Reflector')),
  );
  app.useGlobalFilters(
    new NetworkResponseExceptionFilter(),
    new FallbackExceptionFilter(),
    new HttpExceptionFilter(),
    new DatabaseExceptionFilter(app.get(DataSource)),
    new ValidationFilter(),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      skipMissingProperties: false,
      whitelist: true,
      forbidNonWhitelisted: true,
      disableErrorMessages: false,
      exceptionFactory: (errors: ValidationError[]) => {
        // const messages = errors.map((err) => {
        //   const constraints = err.constraints || {};
        //   const property = err.property;
        //   const value = err.value;
        //   const message = `${property} has wrong value ${value}, ${Object.values(constraints).join(', ')}`;
        //   return message;
        // });
        const messages = flattenValidationErrors(errors);
        return new ValidationException(messages);
      },
    }),
  );
  const config = new DocumentBuilder()
    .setTitle('VilletoStream')
    .setDescription('The backend API powering VilletoStream')
    .setVersion('1.0')
    .addTag('Endpoints')
    .addBearerAuth()
    .addCookieAuth(
      REFRESH_TOKEN_COOKIE_NAME,
      {
        description: 'Refresh token cookie',
        type: 'apiKey',
        in: 'cookie',
      },
      'RefreshToken',
    )
    .addCookieAuth(
      ACCESS_TOKEN_COOKIE_NAME,
      {
        description: 'Access token cookie',
        type: 'apiKey',
        in: 'cookie',
      },
      'AccessToken',
    )
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, documentFactory, {
    swaggerOptions: {
      persistAuthorization: true,
      requestInceptor: (req) => {
        req.credentials = 'include';
        return req;
      },
    },
  });

  // HMR support: gracefully close the app on hot-reload
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(async () => {
      // call Nest's graceful shutdown hooks -> providers' OnModuleDestroy run
      try {
        await app.close();
        console.log('Nest app closed by HMR dispose');
      } catch (err) {
        console.warn('Error closing Nest app during HMR dispose', err);
      }
    });
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
