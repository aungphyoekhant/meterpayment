import { Injectable } from '@nestjs/common';
import { NotificationGateway } from './notification.gateway';
import { PrismaService } from 'src/common/prisma/prisma.service';

@Injectable()
export class NotificationService {
  constructor(
    private prisma: PrismaService,
    private notificationGateway: NotificationGateway,
  ) {}

  async createNotification(data: { meterId: number; title: string; message: string }) {
    const notification = await this.prisma.notification.create({
      data: {
        meterId: data.meterId,
        title: data.title,
        message: data.message,
      },
    });

    this.notificationGateway.sendNotificationToMeter(data.meterId, notification);
    return notification;
  }

  async getNotificationsByMeter(meterId: number) {
    return this.prisma.notification.findMany({
      where: { meterId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markAsRead(id: number) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }
}