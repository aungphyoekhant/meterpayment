import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AppService } from './app.service';
import { SkipThrottle } from '@nestjs/throttler';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @SkipThrottle()
  @Get()
  @ApiOkResponse({
    description: 'Service banner',
    type: String,
    example: '🔀Vealliage Meter Payment System...🤷',
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
