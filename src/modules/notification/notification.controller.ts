import {
  Controller,
  Post,
  Body,
  Get,
  Delete,
  Param,
  ParseIntPipe,
  Query,
  BadRequestException,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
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

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER, Role.MEMBER)
  @ApiOkResponse({
    description: 'Notifications for one meter, or all of them',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/NotificationDataDto' },
            },
          },
        },
      },
    },
  })
  getNotificationList(
    @CurrentUser('role') role: Role,
    @CurrentUser('meterId') memberMeterId: number | undefined,
    @Query('meterId') meterId?: string,
  ) {
    if (role === Role.MEMBER) {
      return memberMeterId === undefined
        ? []
        : this.notificationService.listNotifications(memberMeterId);
    }
    return this.notificationService.listNotifications(
      meterId ? Number(meterId) : undefined,
    );
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ApiOkResponse({ description: 'The notification was deleted' })
  deleteNotification(@Param('id', ParseIntPipe) id: number) {
    return this.notificationService.deleteNotification(id);
  }

  @Delete()
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ApiOkResponse({ description: 'The notifications of one meter were deleted' })
  deleteNotifications(@Query('meterId') meterId?: string) {
    if (!meterId) {
      throw new BadRequestException('meterId is required');
    }

    return this.notificationService.deleteNotifications(Number(meterId));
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
    // response interceptor strips a top-level `message` key. The gateway
    // picks the notification up from the service and emits it to the
    // meter's room.
    return this.notificationService
      .createNotification(notification)
      .then((created) => ({ data: created }));
  }
}
