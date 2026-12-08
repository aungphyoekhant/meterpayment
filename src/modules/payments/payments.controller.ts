import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Delete,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  HttpStatus,
  ParseFilePipe,
  FileTypeValidator,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { Role } from 'generated/prisma/enums';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { PaymentDataDto } from './dto/payment-response.dto';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('total')
  @ResponseMessage('Total payments retrieved successfully')
  @ApiSingleResponse(
    'Total payments retrieved successfully',
    { type: 'number', example: 1250.5 },
    '/api/v1/payments/total',
  )
  async totalPayments() {
    return this.paymentsService.getTotalAmount();
  }

  @Get('meter/:id/total')
  @ResponseMessage('Total payments for meter retrieved successfully')
  @ApiSingleResponse(
    'Total payments for meter retrieved successfully',
    { type: 'number', example: 1250.5 },
    '/api/v1/payments/meter/:id/total',
  )
  async getMeterByIdTotalAmount(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.getMeterByIdTotalAmount(id);
  }

  @Post()
  @Roles(Role.OWNER, Role.MEMBER)
  @UseInterceptors(
    FileInterceptor('transactionImage', {
      limits: { files: 1, fileSize: 5 * 1024 * 1024 },
    }),
  )
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Payment created successfully')
  @ApiSingleResponse(
    'Payment created successfully',
    PaymentDataDto,
    '/api/v1/payments',
    HttpStatus.CREATED,
  )
  async createPayment(
    @Body() dto: CreatePaymentDto,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp|gif)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
    @CurrentUser('role') role: Role,
    @CurrentUser('meterId') meterId?: number,
  ) {
    return this.paymentsService.createPayment(
      dto,
      file,
      role === Role.MEMBER ? (meterId ?? 0) : undefined,
    );
  }

  @Get()
  @ResponseMessage('Payments retrieved successfully')
  @ApiPaginatedResponse(
    'Payments retrieved successfully',
    PaymentDataDto,
    '/api/v1/payments',
  )
  async getPayments(@Query() dto: PaginationDto) {
    return this.paymentsService.getPayments(dto);
  }

  @Get(':id')
  @ResponseMessage('Payment retrieved successfully')
  @ApiSingleResponse(
    'Payment retrieved successfully',
    PaymentDataDto,
    '/api/v1/payments/:id',
  )
  async getPayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.getPayment(id);
  }

  @Patch(':id/approve')
  @ResponseMessage('Payment approved successfully')
  @ApiSingleResponse(
    'Payment approved successfully',
    PaymentDataDto,
    '/api/v1/payments/:id/approve',
  )
  async approvePayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.approvePayment(id);
  }

  @Patch(':id/reject')
  @Roles(Role.OWNER)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Payment rejected successfully')
  @ApiSingleResponse('Payment rejected successfully', PaymentDataDto, '/api/v1/payments/:id/reject')
  async rejectPayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.rejectPayment(id);
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Payment deleted successfully')
  async deletePayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.removePayment(id);
  }
}
