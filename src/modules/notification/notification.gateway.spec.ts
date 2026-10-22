import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { Role } from 'generated/prisma/enums';
import {
  ALL_NOTIFICATIONS_ROOM,
  meterRoom,
  NotificationGateway,
  userRoom,
} from './notification.gateway';
import { NotificationService } from './notification.service';

describe('NotificationGateway', () => {
  let gateway: NotificationGateway;
  let verifyAsync: jest.Mock;
  let resolveMeter: jest.Mock;
  let emit: jest.Mock;
  let to: jest.Mock;

  const makeClient = (auth: unknown) => ({
    id: 'socket-1',
    handshake: { auth },
    join: jest.fn().mockResolvedValue(undefined),
    emit: jest.fn(),
    disconnect: jest.fn(),
  });

  beforeEach(async () => {
    verifyAsync = jest.fn();
    resolveMeter = jest.fn();
    emit = jest.fn();
    to = jest.fn(() => ({ to: jest.fn(() => ({ emit })) }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationGateway,
        {
          provide: NotificationService,
          useValue: {
            getNotification: () => ({ subscribe: jest.fn() }),
            resolveMeter,
          },
        },
        { provide: JwtService, useValue: { verifyAsync } },
      ],
    }).compile();

    gateway = module.get(NotificationGateway);
    (gateway as unknown as { server: unknown }).server = { to };
  });

  describe('handleConnection', () => {
    it('joins the office room for an owner token', async () => {
      verifyAsync.mockResolvedValue({ sub: 1, role: Role.OWNER });
      const client = makeClient({ token: 'owner-token' });

      await gateway.handleConnection(client as never);

      expect(client.join).toHaveBeenCalledWith(ALL_NOTIFICATIONS_ROOM);
    });

    it('joins the user room for a member token', async () => {
      verifyAsync.mockResolvedValue({ sub: 7, role: Role.MEMBER });
      const client = makeClient({ token: 'member-token' });

      await gateway.handleConnection(client as never);

      expect(client.join).toHaveBeenCalledWith(userRoom(7));
    });

    it('joins the meter room for a meter holder', async () => {
      resolveMeter.mockResolvedValue({ id: 42 });
      const client = makeClient({ meterNumber: 'MT-1', phone: '099' });

      await gateway.handleConnection(client as never);

      expect(resolveMeter).toHaveBeenCalledWith('MT-1', '099');
      expect(client.join).toHaveBeenCalledWith(meterRoom(42));
    });

    it('rejects a meter holder whose phone does not match', async () => {
      resolveMeter.mockResolvedValue(null);
      const client = makeClient({ meterNumber: 'MT-1', phone: 'wrong' });

      await gateway.handleConnection(client as never);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith('auth_error', {
        message: 'Unknown meter',
      });
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('rejects a connection without credentials', async () => {
      const client = makeClient({});

      await gateway.handleConnection(client as never);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('rejects an invalid token', async () => {
      verifyAsync.mockRejectedValue(new Error('invalid token'));
      const client = makeClient({ token: 'bad' });

      await gateway.handleConnection(client as never);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalled();
    });
  });

  describe('sendNotificationToMeter', () => {
    it('emits to the meter room and to the office', () => {
      gateway.sendNotificationToMeter(42, { id: 1, title: 'Bill' });

      expect(to).toHaveBeenCalledWith(meterRoom(42));
      expect(emit).toHaveBeenCalledWith('notification', { id: 1, title: 'Bill' });
    });
  });
});
