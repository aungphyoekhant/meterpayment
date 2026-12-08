import { Injectable, NotFoundException } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateNotificationDto } from './dto/notification-create.dto';

@Injectable()
export class NotificationService {
  private static readonly notificationSubject = new Subject<any>();

  constructor(private readonly prisma: PrismaService) {}

  getNotification(): Observable<any> {
    return NotificationService.notificationSubject.asObservable();
  }

  /** The notifications of one meter, newest first. All of them when no meter is given. */
  async listNotifications(meterId?: number) {
    return this.prisma.notification.findMany({
      where: meterId ? { meterId, deletedAt: null } : { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /** Soft-deletes one notification. */
  async deleteNotification(id: number) {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (!count) {
      throw new NotFoundException(`Notification with ID ${id} not found`);
    }

    return { id, deleted: true };
  }

  /** Soft-deletes every notification of one meter and reports how many went. */
  async deleteNotifications(meterId: number) {
    const { count } = await this.prisma.notification.updateMany({
      where: { meterId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    return { deletedCount: count };
  }

  async createNotification(data: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        meterId: data.meterId,
        title: data.title,
        message: data.message,
      },
    });

    NotificationService.notificationSubject.next(notification);
    return notification;
  }

  // --- Added Update Method ---
  async updateNotification(id: number, data: Partial<CreateNotificationDto>) {
    const updatedNotification = await this.prisma.notification.update({
      where: { id },
      data: {
        ...(data.meterId && { meterId: data.meterId }),
        ...(data.title && { title: data.title }),
        ...(data.message && { message: data.message }),
      },
    });

    // Optionally broadcast the update via SSE
    NotificationService.notificationSubject.next(updatedNotification);
    return updatedNotification;
  }
}
