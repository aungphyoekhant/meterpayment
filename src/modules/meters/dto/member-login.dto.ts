import { IsNotEmpty, IsString } from "class-validator";

export class MemberLoginDto {
    @IsString()
    @IsNotEmpty()
    meterNumber! : string;

    @IsString()
    @IsNotEmpty()
    phone! : string;
}