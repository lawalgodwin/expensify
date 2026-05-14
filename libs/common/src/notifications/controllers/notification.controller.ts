import {
  Controller,
  Req,
  Sse,
  UseGuards,
  MessageEvent,
  Get,
  Param,
  HttpStatus,
} from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import type { Request } from 'express';
import { map } from 'rxjs/operators';
import { User } from '../../entities';
import { ApiCookieAuth, ApiOperation } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { CookieAuthGuard } from '../../guards/cookie-auth.guard';
import { CurrentUser, SkipResponseInterceptor } from '@app/common/decorators';

export const ACCESS_TOKEN_COOKIE_NAME = 'access_token';

@Controller('events')
@ApiCookieAuth(ACCESS_TOKEN_COOKIE_NAME)
export class NotificationController {
  constructor(private readonly notificationsService: NotificationService) {}

  @Sse('notifications')
  @ApiOperation({
    summary:
      'Subscribe to real-time notifications via Server-Sent Events (SSE)',
  })
  @UseGuards(CookieAuthGuard)
  sse(@CurrentUser() user: User): Observable<MessageEvent> {
    // const userId = (req.user as User).userId;
    const stream$ = this.notificationsService.getStreamForUser(user.userId);
    // NestJS @Sse() automatically wraps the payload in MessageEvent
    return stream$.pipe(
      map((payload) => ({
        id: payload.seq?.toString(),
        type: payload.type || 'expense.created', // e.g. 'expense.created'
        data: JSON.stringify(payload), // make sure it's a string
      })),
    );
  }

  @Get('notifications/all')
  @ApiOperation({ summary: 'Get all notifications for the current user' })
  @UseGuards(CookieAuthGuard)
  @SkipResponseInterceptor() // Skip any global response transformations
  async getNotifications(@CurrentUser() user: User) {
    // const userId = (req.user as User).userId;
    const { data, meta } =
      await this.notificationsService.getNotificationsForUser(user.userId);
    return {
      status: HttpStatus.OK,
      message: 'Notifications retrieved successfully',
      data,
      meta,
    };
  }

  @Get('notifications/unread-count')
  @ApiOperation({
    summary: 'Get the count of unread notifications for the current user',
  })
  @UseGuards(CookieAuthGuard)
  getUnreadCount(@CurrentUser() user: User) {
    // const userId = (req.user as User).userId;
    return this.notificationsService.getUnreadCountForUser(user.userId);
  }

  @Get('notifications/mark-all-read')
  @ApiOperation({
    summary: 'Mark all notifications as read for the current user',
  })
  @UseGuards(CookieAuthGuard)
  @SkipResponseInterceptor() // Skip any global response transformations
  async markAllRead(@CurrentUser() user: User) {
    // const userId = (req.user as User).userId;
    const { data, meta } = await this.notificationsService.markAllAsReadForUser(
      user.userId,
    );
    return {
      status: HttpStatus.OK,
      message: 'All notifications marked as read successfully',
      data,
      meta,
    };
  }

  @Get('notifications/mark-read/:notificationId')
  @ApiOperation({ summary: 'Mark a specific notification as read' })
  @UseGuards(CookieAuthGuard)
  markRead(
    @CurrentUser() user: User,
    @Param('notificationId') notificationId: string,
  ) {
    // const userId = (req.user as User).userId;
    return this.notificationsService.markAsReadForUser(
      user.userId,
      notificationId,
    );
  }
}
