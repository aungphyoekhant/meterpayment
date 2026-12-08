import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  Get,
  Param,
  Patch,
  ParseIntPipe,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'generated/prisma/enums';
import { Roles } from '../auth/decorators/roles.decorator';
import { PaymentAccountService } from './payment-account.service';
import { CreatePaymentAccountDto } from './dto/create-payment-account.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { UpdatePaymentAccountDto } from './dto/update-payment-account.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  ApiListResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { PaymentAccountDataDto } from './dto/payment-account-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('payment-account')
export class PaymentAccountController {
  constructor(private readonly paymentAccountService: PaymentAccountService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @UseInterceptors(FileInterceptor('qrImage'))
  @ResponseMessage('Payment account created successfully')
  @ApiSingleResponse(
    'Payment account created successfully',
    PaymentAccountDataDto,
    '/api/v1/payment-account',
    HttpStatus.CREATED,
  )
  async createPaymentAccount(
    @Body() dto: CreatePaymentAccountDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.paymentAccountService.createPaymentAccount(dto, file);
  }

  @Get()
  @Roles(Role.OWNER, Role.MEMBER)
  @ResponseMessage('Payment accounts retrieved successfully')
  @ApiListResponse(
    'Payment accounts retrieved successfully',
    PaymentAccountDataDto,
    '/api/v1/payment-account',
  )
  async getPaymentAccounts() {
    return this.paymentAccountService.getPaymentAccounts();
  }

  @Get(':id')
  @ResponseMessage('Payment account retrieved successfully')
  @ApiSingleResponse(
    'Payment account retrieved successfully',
    PaymentAccountDataDto,
    '/api/v1/payment-account/:id',
  )
  async getPaymentAccount(@Param('id', ParseIntPipe) id: number) {
    return this.paymentAccountService.getPaymentAccount(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @UseInterceptors(FileInterceptor('qrImage'))
  @ResponseMessage('Payment account updated successfully')
  @ApiSingleResponse(
    'Payment account updated successfully',
    PaymentAccountDataDto,
    '/api/v1/payment-account/:id',
  )
  async updatePaymentAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePaymentAccountDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.paymentAccountService.updatePaymentAccout(id, dto, file);
  }
}
