import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let deleteMany: jest.Mock;
  let findMany: jest.Mock;
  let findFirst: jest.Mock;

  beforeEach(async () => {
    deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    findMany = jest.fn().mockResolvedValue([]);
    findFirst = jest.fn().mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        {
          provide: PrismaService,
          useValue: {
            notification: { deleteMany, findMany, findFirst },
            meter: { findFirst },
          },
        },
      ],
    }).compile();

    service = module.get(NotificationService);
  });

  describe('deleteNotification', () => {
    it('deletes the notification and reports it', async () => {
      const result = await service.deleteNotification(7);

      expect(deleteMany).toHaveBeenCalledWith({ where: { id: 7 } });
      expect(result).toEqual({ id: 7, deleted: true });
    });

    it('throws when the notification does not exist', async () => {
      deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.deleteNotification(7)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('deleteNotifications', () => {
    it('deletes every notification of the meter', async () => {
      deleteMany.mockResolvedValue({ count: 3 });

      const result = await service.deleteNotifications(42);

      expect(deleteMany).toHaveBeenCalledWith({ where: { meterId: 42 } });
      expect(result).toEqual({ deletedCount: 3 });
    });
  });

  describe('listNotifications', () => {
    it('filters by meter', async () => {
      await service.listNotifications(42);

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { meterId: 42 } }),
      );
    });

    it('lists everything when no meter is given', async () => {
      await service.listNotifications();

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
    });
  });

  describe('resolveMeter', () => {
    it('returns null when the number and phone do not match', async () => {
      await expect(service.resolveMeter('MT-1', 'wrong')).resolves.toBeNull();
    });
  });
});
