import { ApiProperty } from "@nestjs/swagger";

export class MemberLoginResponseDto {
    @ApiProperty({ example : 2004})
    meterNumber!: number;

    @ApiProperty({ example : '09765336447'})
    phone!: string;

}