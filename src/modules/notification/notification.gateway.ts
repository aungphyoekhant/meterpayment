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
import { Role } from 'generated/prisma/enums';
import { NotificationService } from './notification.service';

/** The notifications of one meter. */
export const meterRoom = (meterId: number) => `meter:${meterId}`;
/** The notifications of one signed-in user. */
export const userRoom = (userId: number | string) => `user:${userId}`;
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
  ) {}

  afterInit() {
    // Every notification the app creates is routed to the rooms that want it,
    // wherever it came from: the admin form, a payment, an import.
    this.notificationService
      .getNotification()
      .subscribe((notification) => {
        this.sendNotificationToMeter(notification.meterId, notification);
      });
  }

  async handleConnection(client: Socket) {
    const auth = (client.handshake.auth ?? {}) as {
      token?: string;
      meterNumber?: string;
      phone?: string;
    };

    try {
      // A signed-in operator or member.
      if (auth.token) {
        const payload = await this.jwtService.verifyAsync<{
          sub: number;
          role: Role;
        }>(auth.token);

        // The office sees every notification, a member only their own.
        const room =
          payload.role === Role.OWNER
            ? ALL_NOTIFICATIONS_ROOM
            : userRoom(payload.sub);

        await client.join(room);
        this.logger.log(`Socket ${client.id} joined ${room}`);
        return;
      }

      // A meter holder, identified by meter number and phone.
      if (auth.meterNumber && auth.phone) {
        const meter = await this.notificationService.resolveMeter(
          auth.meterNumber,
          auth.phone,
        );

        if (!meter) {
          client.emit('auth_error', { message: 'Unknown meter' });
          client.disconnect(true);
          return;
        }

        const room = meterRoom(meter.id);
        await client.join(room);
        this.logger.log(`Socket ${client.id} joined ${room}`);
        return;
      }

      client.emit('auth_error', { message: 'Authentication required' });
      client.disconnect(true);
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
