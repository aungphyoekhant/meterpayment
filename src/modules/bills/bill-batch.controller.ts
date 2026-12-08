import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'generated/prisma/enums';
import { ApiSingleResponse } from 'src/common/decorators/api-response.decorator';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BillBatchService } from './bill-batch.service';
import { requiresPostpaidBillReview } from './bill-review-mode';
import { IssueBillBatchDto, PreviewBillBatchDto } from './dto/bill-batch.dto';
import {
  BillBatchIssueResultDto,
  BillBatchPreviewDto,
  BillBatchSettingsDto,
} from './dto/bill-batch-response.dto';

@Controller('bills/batch')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OWNER)
export class BillBatchController {
  constructor(private readonly batches: BillBatchService) {}

  @Get('settings')
  @ApiSingleResponse(
    'Bill batch settings retrieved',
    BillBatchSettingsDto,
    '/api/v1/bills/batch/settings',
  )
  getSettings() {
    return { reviewRequired: requiresPostpaidBillReview() };
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Bill batch previewed')
  @ApiSingleResponse(
    'Bill batch previewed',
    BillBatchPreviewDto,
    '/api/v1/bills/batch/preview',
  )
  preview(
    @CurrentUser('id') ownerId: number,
    @Body() dto: PreviewBillBatchDto,
  ) {
    return this.batches.preview(ownerId, dto);
  }

  @Post('issue')
  @ResponseMessage('Bill batch issued')
  @ApiSingleResponse(
    'Bill batch issued',
    BillBatchIssueResultDto,
    '/api/v1/bills/batch/issue',
    HttpStatus.CREATED,
  )
  issue(@CurrentUser('id') ownerId: number, @Body() dto: IssueBillBatchDto) {
    return this.batches.issue(ownerId, dto);
  }
}
