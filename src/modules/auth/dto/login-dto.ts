import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";

export class LoginDto {
    @ApiProperty({
        description: 'The user email address',
        example: 'user@example.com',
    })
    @IsEmail()
    @IsNotEmpty()
    email! : string;

    @ApiProperty({
        description: 'The user password',
        example: 'password',
    })
    @IsString()
    @IsNotEmpty()
    password! : string;

}