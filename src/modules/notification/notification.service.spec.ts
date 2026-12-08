import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let updateMany: jest.Mock;
  let findMany: jest.Mock;

  beforeEach(async () => {
    updateMany = jest.fn().mockResolvedValue({ count: 1 });
    findMany = jest.fn().mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        {
          provide: PrismaService,
          useValue: {
            notification: { updateMany, findMany },
          },
        },
      ],
    }).compile();

    service = module.get(NotificationService);
  });

  describe('deleteNotification', () => {
    it('soft-deletes the notification and reports it', async () => {
      const result = await service.deleteNotification(7);

      expect(updateMany).toHaveBeenCalledWith({
        where: { id: 7, deletedAt: null },
        data: { deletedAt: expect.any(Date) },
      });
      expect(result).toEqual({ id: 7, deleted: true });
    });

    it('throws when the notification does not exist', async () => {
      updateMany.mockResolvedValue({ count: 0 });

      await expect(service.deleteNotification(7)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('deleteNotifications', () => {
    it('soft-deletes every notification of the meter', async () => {
      updateMany.mockResolvedValue({ count: 3 });

      const result = await service.deleteNotifications(42);

      expect(updateMany).toHaveBeenCalledWith({
        where: { meterId: 42, deletedAt: null },
        data: { deletedAt: expect.any(Date) },
      });
      expect(result).toEqual({ deletedCount: 3 });
    });
  });

  describe('listNotifications', () => {
    it('filters by meter and excludes soft-deleted', async () => {
      await service.listNotifications(42);

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { meterId: 42, deletedAt: null } }),
      );
    });

    it('lists everything non-deleted when no meter is given', async () => {
      await service.listNotifications();

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { deletedAt: null } }),
      );
    });
  });
});
