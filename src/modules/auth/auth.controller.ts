import { Body, Controller, Get, HttpStatus, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register-dto';
import { LoginDto } from './dto/login-dto';
import { Throttle } from '@nestjs/throttler';
import { Public } from './decorators/public.decorator';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { CreateManagedUserDto } from './dto/create-managed-user.dto';
import { ManagedUserResponseDto } from './dto/managed-user-response.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { Role } from 'generated/prisma/enums';
import { ApiListResponse, ApiSingleResponse } from 'src/common/decorators/api-response.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({
    default: {
      limit: 20,
      ttl: 3600000,
    },
  })
  @Public()
  @Post('register')
  @ApiSingleResponse(
    'User register successful',
    RegisterResponseDto,
    '/api/v1/auth/register',
    HttpStatus.CREATED,
  )
  async regiser(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Throttle({
    default: {
      limit: 200,
      ttl: 10000,
    },
  })
  @Public()
  @ApiSingleResponse(
    'Login successful',
    LoginResponseDto,
    '/api/v1/auth/login',
    HttpStatus.CREATED,
  )
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ApiSingleResponse('User created successfully', RegisterResponseDto, '/api/v1/auth/users', HttpStatus.CREATED)
  async createManagedUser(@Body() dto: CreateManagedUserDto) {
    return this.authService.createManagedUser(dto);
  }

  @Get('users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ApiListResponse('Users retrieved successfully', ManagedUserResponseDto, '/api/v1/auth/users')
  async listManagedUsers() {
    return this.authService.listManagedUsers();
  }

  @Get('users/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ApiSingleResponse('User retrieved successfully', ManagedUserResponseDto, '/api/v1/auth/users/:id')
  async getManagedUser(@Param('id', ParseIntPipe) id: number) {
    return this.authService.getManagedUser(id);
  }
}
