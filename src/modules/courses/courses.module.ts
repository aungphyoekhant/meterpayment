import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { S3Module } from '../s3/s3.module';
import { NfcModule } from '../nfc/nfc.module';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
@Module({
  imports: [PrismaModule, S3Module, NfcModule],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
