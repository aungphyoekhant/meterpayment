import {
  Body,
  Controller,
  Get,
  ForbiddenException,
  FileTypeValidator,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseFilePipe,
  Patch,
  Post,
  Query,
  Delete,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CardTopUpStatus, Role } from 'generated/prisma/enums';
import { ApiExtraModels, getSchemaPath } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
import { CardWalletService, MeterWalletSession } from './card-wallet.service';
import { CreateCardTopUpDto, CreateMeterWalletTopUpDto, RejectCardTopUpDto } from './dto/card-wallet.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  ApiListResponse,
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { NfcService } from './nfc.service';
import { NfcCardService } from './nfc-card.service';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateCardStatusDto } from './dto/update-card-status.dto';
import { UpdateCardDto } from './dto/update-card.dto';
import { CardResponseDto } from './dto/card-response.dto';
import { CardQrResponseDto } from './dto/card-qr-response.dto';
import { CardHolderResponseDto } from './dto/card-holder-response.dto';
import { ScanRequestDto } from './dto/scan-request.dto';
import {
  CustomerMeterSummaryDto,
  ScanResponseDto,
} from './dto/scan-response.dto';
import { PreviewPaymentDto } from './dto/payment-preview.dto';
import {
  PostpaidPreviewResponseDto,
  PrepaidPreviewResponseDto,
} from './dto/payment-preview-response.dto';
import { PaymentsService } from '../payments/payments.service';
import {
  ConfirmCounterPaymentDto,
  CounterPaymentResponseDto,
} from '../payments/dto/counter-payment.dto';
import { NfcPaymentService } from './nfc-payment.service';
import {
  MemberMeterWalletPaymentDto,
  NfcPaymentResultDto,
  SyncTapToPayRequestDto,
  TapToPayRequestDto,
  WalletReconciliationDto,
  WalletReconciliationQueryDto,
} from './dto/nfc-payment.dto';

@Controller('nfc')
export class NfcController {
  constructor(
    private readonly nfcService: NfcService,
    private readonly cardService: NfcCardService,
    private readonly paymentsService: PaymentsService,
    private readonly cardWalletService: CardWalletService,
    private readonly nfcPaymentService: NfcPaymentService,
  ) {}

  private requireMeterWallet(user: Partial<MeterWalletSession>): MeterWalletSession {
    if (!user.meterId || !user.cardId || !user.cardUserId) {
      throw new ForbiddenException('Sign in with your linked NFC card to use its wallet');
    }
    return { meterId: user.meterId, cardId: user.cardId, cardUserId: user.cardUserId };
  }

  @Get('wallet/member')
  @Roles(Role.MEMBER)
  async meterWallet(@CurrentUser() user: Partial<MeterWalletSession>) {
    return this.cardWalletService.getMeterWallet(this.requireMeterWallet(user));
  }

  @Get('wallet/member/top-ups')
  @Roles(Role.MEMBER)
  async meterTopUps(@CurrentUser() user: Partial<MeterWalletSession>) {
    return this.cardWalletService.listMeterTopUps(this.requireMeterWallet(user));
  }

  @Post('wallet/member/top-ups')
  @Roles(Role.MEMBER)
  @UseInterceptors(FileInterceptor('receiptImage', {
    limits: { files: 1, fileSize: 5 * 1024 * 1024 },
  }))
  async requestMeterTopUp(
    @CurrentUser() user: Partial<MeterWalletSession>,
    @Body() dto: CreateMeterWalletTopUpDto,
    @UploadedFile(new ParseFilePipe({
      validators: [new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp|gif)$/ })],
    })) file: Express.Multer.File,
  ) {
    const { id, status } = await this.cardWalletService.submitMeterTopUp(this.requireMeterWallet(user), dto, file);
    return { id, status };
  }

  @Post('payments/member/bills/:billId')
  @Roles(Role.MEMBER)
  @ResponseMessage('NFC wallet payment processed')
  async payMemberBill(
    @Param('billId', ParseIntPipe) billId: number,
    @Body() dto: MemberMeterWalletPaymentDto,
    @CurrentUser() user: Partial<MeterWalletSession>,
  ) {
    const session = this.requireMeterWallet(user);
    return this.nfcPaymentService.payMemberBill(
      { meterId: session.meterId, cardId: session.cardId, userId: session.cardUserId },
      billId,
      dto,
    );
  }

  // Device-authenticated: the reader signs the tap, not a logged-in user.
  @Post('payments/tap')
  @Public()
  @ResponseMessage('NFC tap processed')
  @ApiSingleResponse(
    'NFC tap processed',
    NfcPaymentResultDto,
    '/api/v1/nfc/payments/tap',
  )
  async tapToPay(@Body() dto: TapToPayRequestDto) {
    return this.nfcPaymentService.tap(dto);
  }

  @Post('payments/sync')
  @Public()
  @ResponseMessage('Offline NFC payments synced')
  @ApiListResponse(
    'Offline NFC payments synced',
    NfcPaymentResultDto,
    '/api/v1/nfc/payments/sync',
  )
  async syncOfflinePayments(@Body() dto: SyncTapToPayRequestDto) {
    return this.nfcPaymentService.sync(dto);
  }

  @Get('wallet/reconciliation')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Wallet reconciliation retrieved successfully')
  @ApiSingleResponse(
    'Wallet reconciliation retrieved successfully',
    WalletReconciliationDto,
    '/api/v1/nfc/wallet/reconciliation',
  )
  async reconcileWallets(@Query() query: WalletReconciliationQueryDto) {
    return this.nfcPaymentService.reconcile(query);
  }

  @Get('wallet/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.EMPLOYEE, Role.MEMBER, Role.CASHIER)
  async myWallet(@CurrentUser('id') userId: number) {
    if (!userId) throw new ForbiddenException('Use the meter wallet from the member dashboard');
    return this.cardWalletService.getMyWallet(userId);
  }

  @Get('wallet/top-ups/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.EMPLOYEE, Role.MEMBER, Role.CASHIER)
  async myTopUps(@CurrentUser('id') userId: number) {
    if (!userId) throw new ForbiddenException('Use the meter wallet from the member dashboard');
    return this.cardWalletService.listMyTopUps(userId);
  }

  @Post('wallet/top-ups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.EMPLOYEE, Role.MEMBER, Role.CASHIER)
  @UseInterceptors(
    FileInterceptor('receiptImage', {
      limits: { files: 1, fileSize: 5 * 1024 * 1024 },
    }),
  )
  async submitTopUp(
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCardTopUpDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!userId) throw new ForbiddenException('Use the meter wallet from the member dashboard');
    return this.cardWalletService.submitTopUp(userId, dto, file);
  }

  @Get('wallet/top-ups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  async topUps(@Query('status') status?: CardTopUpStatus) {
    return this.cardWalletService.listTopUps(status);
  }

  @Patch('wallet/top-ups/:id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  async approveTopUp(@Param('id', ParseIntPipe) id: number) {
    return this.cardWalletService.approveTopUp(id);
  }

  @Patch('wallet/top-ups/:id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  async rejectTopUp(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectCardTopUpDto,
  ) {
    return this.cardWalletService.rejectTopUp(id, dto.rejectionReason);
  }

  @Post('cards')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card registered successfully')
  @ApiSingleResponse(
    'Card registered successfully',
    CardResponseDto,
    '/api/v1/nfc/cards',
    HttpStatus.CREATED,
  )
  async registerCard(@Body() dto: CreateCardDto) {
    return this.cardService.register(dto);
  }

  @Get('cards')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Cards retrieved successfully')
  @ApiPaginatedResponse(
    'Cards retrieved successfully',
    CardResponseDto,
    '/api/v1/nfc/cards',
  )
  async getCards(@Query() dto: PaginationDto) {
    return this.cardService.getCards(dto);
  }

  @Get('card-holders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card holders retrieved successfully')
  @ApiListResponse(
    'Card holders retrieved successfully',
    CardHolderResponseDto,
    '/api/v1/nfc/card-holders',
  )
  async getCardHolders() {
    return this.cardService.getCardHolders();
  }

  @Get('me/card')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE)
  @ResponseMessage('Employee NFC card retrieved successfully')
  @ApiSingleResponse(
    'Employee NFC card retrieved successfully',
    CardResponseDto,
    '/api/v1/nfc/me/card',
  )
  async getMyEmployeeCard(@CurrentUser('id') userId: number) {
    return this.cardService.getEmployeeCard(userId);
  }

  @Get('me/card/qr')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE)
  @ResponseMessage('Employee NFC card QR retrieved successfully')
  @ApiSingleResponse(
    'Employee NFC card QR retrieved successfully',
    CardQrResponseDto,
    '/api/v1/nfc/me/card/qr',
  )
  async getMyEmployeeCardQr(@CurrentUser('id') userId: number) {
    return this.cardService.getEmployeeCardQr(userId);
  }

  @Get('cards/:id/qr')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card QR code generated successfully')
  @ApiSingleResponse(
    'Card QR code generated successfully',
    CardQrResponseDto,
    '/api/v1/nfc/cards/:id/qr',
  )
  async getCardQr(@Param('id', ParseIntPipe) id: number) {
    return this.cardService.getQrCode(id);
  }

  // Device-authenticated, not JWT-authenticated: the counter reader proves
  // identity with its Ed25519 key, verified in DeviceAuthService.
  @Post('scan')
  @Public()
  @ResponseMessage('Customer identified successfully')
  @ApiSingleResponse(
    'Customer identified successfully',
    ScanResponseDto,
    '/api/v1/nfc/scan',
  )
  async scan(@Body() dto: ScanRequestDto) {
    return this.nfcService.scan(dto);
  }

  @Get('cards/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card retrieved successfully')
  @ApiSingleResponse(
    'Card retrieved successfully',
    CardResponseDto,
    '/api/v1/nfc/cards/:id',
  )
  async getCard(@Param('id', ParseIntPipe) id: number) {
    return this.cardService.getCard(id);
  }

  @Patch('cards/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card status updated successfully')
  @ApiSingleResponse(
    'Card status updated successfully',
    CardResponseDto,
    '/api/v1/nfc/cards/:id/status',
  )
  async updateCardStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCardStatusDto,
  ) {
    return this.cardService.updateStatus(id, dto);
  }

  @Patch('cards/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card updated successfully')
  @ApiSingleResponse(
    'Card updated successfully',
    CardResponseDto,
    '/api/v1/nfc/cards/:id',
  )
  async updateCard(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCardDto,
  ) {
    return this.cardService.update(id, dto);
  }

  @Delete('cards/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Card deleted successfully')
  @ApiSingleResponse(
    'Card deleted successfully',
    { type: 'object' },
    '/api/v1/nfc/cards/:id',
  )
  async deleteCard(@Param('id', ParseIntPipe) id: number) {
    return this.cardService.remove(id);
  }

  @Get('customers/:customerId/meters')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.CASHIER)
  @ResponseMessage('Customer meters retrieved successfully')
  @ApiListResponse(
    'Customer meters retrieved successfully',
    CustomerMeterSummaryDto,
    '/api/v1/nfc/customers/:customerId/meters',
  )
  async getCustomerMeters(
    @Param('customerId', ParseIntPipe) customerId: number,
  ) {
    return this.nfcService.getCustomerMeters(customerId);
  }

  @Post('payments/preview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.CASHIER)
  @ResponseMessage('Payment preview ready')
  @ApiExtraModels(PrepaidPreviewResponseDto, PostpaidPreviewResponseDto)
  @ApiSingleResponse(
    'Payment preview ready',
    {
      oneOf: [
        { $ref: getSchemaPath(PrepaidPreviewResponseDto) },
        { $ref: getSchemaPath(PostpaidPreviewResponseDto) },
      ],
      discriminator: { propertyName: 'billingType' },
    },
    '/api/v1/nfc/payments/preview',
  )
  async previewPayment(@Body() dto: PreviewPaymentDto) {
    return this.nfcService.previewPayment(dto);
  }

  @Post('payments/confirm')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.CASHIER)
  @ResponseMessage('Payment confirmed successfully')
  @ApiSingleResponse(
    'Payment confirmed successfully',
    CounterPaymentResponseDto,
    '/api/v1/nfc/payments/confirm',
    HttpStatus.CREATED,
  )
  async confirmPayment(@Body() dto: ConfirmCounterPaymentDto) {
    return this.paymentsService.confirmCounterPayment(dto);
  }
}
