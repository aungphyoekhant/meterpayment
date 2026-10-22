import {
  Controller,
  Post,
  Body,
  Sse,
  Get,
  Query,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Role } from 'generated/prisma/enums';
import { CreateNotificationDto } from './dto/notification-create.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { ApiSingleResponse } from 'src/common/decorators/api-response.decorator';
import {
  NotificationDataDto,
  NotificationResponseDto,
} from './dto/notification-response.dto';
import { filter, map, merge, Observable, interval } from 'rxjs';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // EventSource cannot send an Authorization header, so the stream stays public.
  // Pass meterId to only receive the notifications of one meter.
  @Public()
  @Sse('events')
  @ApiOkResponse({
    description: 'Server sent event stream of notifications',
    content: {
      'text/event-stream': {
        schema: {
          type: 'string',
          example: 'data: {"id":3,"title":"Bill issued"}',
        },
      },
    },
  })
  getNotifications(@Query('meterId') meterId?: string): Observable<unknown> {
    const notifications = this.notificationService.getNotification();

    // The stream is a broadcast, so filter it down to one meter when asked.
    const scoped = meterId
      ? notifications.pipe(
          filter((notification) => notification.meterId === Number(meterId)),
        )
      : notifications;

    return merge(
      scoped.pipe(map((notification) => ({ data: notification }))),
      // Heartbeat: stops proxies from dropping an idle stream. A comment frame
      // is ignored by EventSource, so it never reaches the client as data.
      interval(15000).pipe(map(() => ({ comment: 'ping' }))),
    );
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ApiOkResponse({
    description: 'Notifications for one meter, or all of them',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            data: { type: 'array', items: { $ref: '#/components/schemas/NotificationDataDto' } },
          },
        },
      },
    },
  })
  getNotificationList(@Query('meterId') meterId?: string) {
    return this.notificationService.listNotifications(
      meterId ? Number(meterId) : undefined,
    );
  }

  @Post('send')
  @ResponseMessage('Notification sent successfully')
  @ApiSingleResponse(
    'Notification sent successfully',
    NotificationResponseDto,
    '/api/v1/notifications/send',
    HttpStatus.CREATED,
  )
  sendNotification(@Body() notification: CreateNotificationDto) {
    // Wrapped so the notification's own `message` column survives: the
    // response interceptor strips a top-level `message` key.
    return this.notificationService
      .createNotification(notification)
      .then((created) => ({ data: created }));
  }
}
