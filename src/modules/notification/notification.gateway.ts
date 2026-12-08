import { Logger } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { Role } from 'generated/prisma/enums';
import { NotificationService } from './notification.service';

/** The notifications of one meter. */
export const meterRoom = (meterId: number) => `meter:${meterId}`;
/** Every notification. The office subscribes to this one. */
export const ALL_NOTIFICATIONS_ROOM = 'notifications';

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class NotificationGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationGateway.name);

  constructor(
    private readonly notificationService: NotificationService,
    private readonly jwtService: JwtService,
    private readonly jwtStrategy: JwtStrategy,
  ) {}

  afterInit() {
    // Every notification the app creates is routed to the rooms that want it,
    // wherever it came from: the admin form, a payment, an import.
    this.notificationService.getNotification().subscribe((notification) => {
      this.sendNotificationToMeter(notification.meterId, notification);
    });
  }

  async handleConnection(client: Socket) {
    const token: unknown = client.handshake.auth?.token;

    try {
      if (typeof token !== 'string' || !token) {
        client.emit('auth_error', { message: 'Authentication required' });
        client.disconnect(true);
        return;
      }

      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        meterId?: number;
        cardId?: number;
      }>(token);
      const user = await this.jwtStrategy.validate(payload);
      const room =
        'meterId' in user
          ? meterRoom(user.meterId)
          : user.role === Role.OWNER
            ? ALL_NOTIFICATIONS_ROOM
            : null;

      if (!room) {
        client.disconnect(true);
        return;
      }

      await client.join(room);
      this.logger.log(`Socket ${client.id} joined ${room}`);
    } catch (error) {
      this.logger.error(
        `Socket ${client.id} rejected: ${(error as Error).message}`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Socket ${client.id} disconnected`);
  }

  /** Routes a notification to its meter and to the office. */
  sendNotificationToMeter(meterId: number, notification: unknown) {
    this.server
      .to(meterRoom(meterId))
      .to(ALL_NOTIFICATIONS_ROOM)
      .emit('notification', notification);
  }
}
