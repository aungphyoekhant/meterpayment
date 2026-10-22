import { Controller, Post, Body, Sse, HttpStatus } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { Public } from '../auth/decorators/public.decorator';
import { CreateNotificationDto } from './dto/notification-create.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { ApiSingleResponse } from 'src/common/decorators/api-response.decorator';
import { NotificationResponseDto } from './dto/notification-response.dto';
import { map, Observable, interval, switchMap } from 'rxjs';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // EventSource cannot send an Authorization header, so the stream stays public.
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
  getNotifications(): Observable<any> {
    // Example using interval to periodically emit or poll data streams
    return interval(5000).pipe(
      switchMap(() => this.notificationService.getNotification()),
      map((notification) => ({ data: notification })),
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
