import { Module } from '@nestjs/common';
import { MetersController } from './meters.controller';
import { MetersService } from './meters.service';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports : [
    PrismaModule,
    AuthModule,
  ],
  controllers: [MetersController],
  providers: [MetersService]
})
export class MetersModule {}
