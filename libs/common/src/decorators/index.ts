import { Reflector } from '@nestjs/core';
import { SKIP_RESPONSE_INTERCEPTOR } from '../constants';

export * from './is-corporate-email.validator';
export * from './auth.decorator';

export const SkipResponseInterceptor = Reflector.createDecorator<boolean>({
  key: SKIP_RESPONSE_INTERCEPTOR,
});
