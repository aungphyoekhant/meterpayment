import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  LedgerEntryResponseDto,
  MeterAccountResponseDto,
} from './dto/meter-account-response.dto';
import { MeterAccountService } from './meter-account.service';

@Controller('meter-accounts')
export class MeterAccountController {
  constructor(private readonly meterAccountService: MeterAccountService) {}

  @Post(':meterId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Meter account is ready')
  @ApiSingleResponse(
    'Meter account opened for a prepaid meter',
    MeterAccountResponseDto,
    '/api/v1/meter-accounts/:meterId',
    HttpStatus.CREATED,
  )
  async openAccount(@Param('meterId', ParseIntPipe) meterId: number) {
    return this.meterAccountService.openAccount(meterId);
  }

  @Get(':meterId')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Meter account retrieved successfully')
  @ApiSingleResponse(
    'Meter account retrieved successfully',
    MeterAccountResponseDto,
    '/api/v1/meter-accounts/:meterId',
  )
  async getAccount(@Param('meterId', ParseIntPipe) meterId: number) {
    return this.meterAccountService.getAccount(meterId);
  }

  @Get(':meterId/ledger')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Ledger retrieved successfully')
  @ApiPaginatedResponse(
    'Ledger entries retrieved successfully',
    LedgerEntryResponseDto,
    '/api/v1/meter-accounts/:meterId/ledger',
  )
  async getLedger(
    @Param('meterId', ParseIntPipe) meterId: number,
    @Query() dto: PaginationDto,
  ) {
    return this.meterAccountService.getLedger(meterId, dto);
  }
}
