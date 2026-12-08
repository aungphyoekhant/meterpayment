import { ApiProperty } from '@nestjs/swagger';
import { Role } from 'generated/prisma/enums';

export class CardHolderResponseDto {
  @ApiProperty({ type: 'integer' })
  id!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: Role })
  role!: Role;
}
