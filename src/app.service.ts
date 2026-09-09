import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return '🔀Vealliage Meter Payment System...🤷';
  }
}
