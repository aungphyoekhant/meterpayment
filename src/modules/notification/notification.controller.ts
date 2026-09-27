import {
  Controller,
  Post,
  Body,
  Sse,
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { Public } from '../auth/decorators/public.decorator';
import { CreateNotificationDto } from './dto/notification-create.dto';
import { map, Observable, interval, switchMap } from 'rxjs';

@Public()
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Sse('events')
  getNotifications(): Observable<any> {
    // Example using interval to periodically emit or poll data streams
    return interval(5000).pipe(
      switchMap(() => this.notificationService.getNotification()),
      map((notification) => ({ data: notification })),
    );
  }

  @Post('send')
  sendNotification(
    @Body() notification: CreateNotificationDto
  ) {
    return this.notificationService.createNotification(notification);
  }
}