import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiSingleResponse } from './common/decorators/api-response.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @SkipThrottle()
  @Get()
  @ApiSingleResponse('Service banner', {
    type: 'string',
    example: '🔀Vealliage Meter Payment System...🤷',
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
