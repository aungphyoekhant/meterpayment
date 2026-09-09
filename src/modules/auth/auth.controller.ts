import { Body, Controller, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register-dto';
import { LoginDto } from './dto/login-dto';
import { Throttle } from '@nestjs/throttler';
import { Public } from './decorators/public.decorator';
import { LoginResponseDto } from './dto/login-response.dto';
import { ApiSingleResponse } from 'src/common/decorators/api-response.decorator';
import { RegisterResponseDto } from './dto/register-response.dto';



@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService
    ){}

    @Throttle({
        default : {
            limit : 5,
            ttl : 3600000,
        }
    })
    @Public()
    @Post('register')
    @ApiSingleResponse('User register successful', RegisterResponseDto, '/api/v1/auth/register',
        HttpStatus.CREATED,
    )
   
    async regiser(@Body() dto: RegisterDto){
        return this.authService.register(dto);
    }

    @Throttle({
        default : {
            limit : 5,
            ttl : 10000,
        }
    })
    @Public()
    @ApiSingleResponse('Login successful', LoginResponseDto, '/api/v1/auth/login',
        HttpStatus.CREATED,
    )
    @Post('login')
    async login(@Body() dto : LoginDto){
        return this.authService.login(dto);
    }

}

