import { Controller, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { NotificationService } from './notification.service';

@Controller('notification')
export class NotificationController {
    constructor(
        private readonly notificationService: NotificationService,
    ) {}

    @Get('meter/:id')
    async getNotificationsByMeter(
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.notificationService.getNotificationsByMeter(id);
    }

    @Patch(':id/read')
    async markAsRead(
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.notificationService.markAsRead(id);
    }
}