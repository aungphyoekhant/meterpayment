import { ApiProperty } from '@nestjs/swagger';

export class NotificationDataDto {
  @ApiProperty({
    description: 'Notification ID',
    type: 'integer',
    example: 3,
  })
  id!: number;

  @ApiProperty({
    description: 'ID of the meter the notification is addressed to',
    type: 'integer',
    example: 10,
  })
  meterId!: number;

  @ApiProperty({
    description: 'Short title of the notification',
    type: 'string',
    example: 'Bill issued',
  })
  title!: string;

  @ApiProperty({
    description: 'Body of the notification',
    type: 'string',
    example: 'Your bill for this month is ready to pay.',
  })
  message!: string;

  @ApiProperty({
    description: 'Whether the member has read the notification',
    type: 'boolean',
    example: false,
  })
  isRead!: boolean;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the notification was created',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of the last update',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of soft deletion, if deleted',
    type: 'string',
    format: 'date-time',
    required: false,
    nullable: true,
    example: null,
  })
  deletedAt!: Date | null;
}

export class NotificationResponseDto {
  @ApiProperty({
    description: 'Data payload wrapper',
    type: () => NotificationDataDto,
    example: {
      id: 5,
      meterId: 3,
      title: 'Bill issued',
      message: 'Your bill is ready to pay',
      isRead: false,
      createdAt: '2026-09-08T08:08:52.831Z',
    },
  })
  data!: NotificationDataDto;
}
