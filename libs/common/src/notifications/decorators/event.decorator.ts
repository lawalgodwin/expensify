import { NotificationEvent } from '../events';
import { EventPattern } from '@nestjs/microservices';

export const OnEmailNotificationEvent = (
  event: NotificationEvent,
  options?: any,
) => EventPattern(event, options);
