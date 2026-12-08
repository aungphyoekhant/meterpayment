import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CardMemberLoginDto {
  @ApiProperty({ example: 'K7M4Q2X9P8R3T6WA' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  cardIdentifier!: string;

  @ApiProperty({ example: 'member@example.com' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ format: 'password', writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password!: string;
}
