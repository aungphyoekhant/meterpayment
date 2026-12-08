import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Param,
  ParseIntPipe,
  Query,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { CreateBillResponseDto } from './dto/create-response-bill.dto';
import {
  BillDataDto,
  BillListItemDto,
  BillSummaryDto,
} from './dto/bill-response.dto';

@Controller('bills')
export class BillsController {
  constructor(private readonly billsService: BillsService) {}

  @Post()
  @ResponseMessage('Bill created successfully')
  @ApiSingleResponse(
    'Bill created successfully',
    CreateBillResponseDto,
    '/api/v1/bills',
    HttpStatus.CREATED,
  )
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  async createBill(@Body() dto: CreateBillDto) {
    return this.billsService.createBill(dto);
  }

  @Get('all')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Bills retrieved successfully')
  @ApiPaginatedResponse(
    'Bills retrieved successfully',
    BillListItemDto,
    '/api/v1/bills/all',
  )
  async getAllBills(@Query() dto: PaginationDto) {
    return this.billsService.getAllBills(dto);
  }

  @Get('member')
  @Roles(Role.MEMBER)
  @ResponseMessage('Bills retrieved successfully')
  @ApiPaginatedResponse(
    'Bills retrieved successfully',
    BillListItemDto,
    '/api/v1/bills/member',
  )
  async getMemberBills(
    @CurrentUser('meterId') meterId: number | undefined,
    @Query() dto: PaginationDto,
  ) {
    if (meterId === undefined) throw new NotFoundException('Meter not found');
    return this.billsService.getMemberBills(meterId, dto);
  }

  @Get('summary')
  @Roles(Role.OWNER)
  @ResponseMessage('Bill summary retrieved successfully')
  @ApiSingleResponse(
    'Bill summary retrieved successfully',
    BillSummaryDto,
    '/bills/summary',
  )
  async getBillSummary() {
    return this.billsService.getBillSummary();
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER, Role.MEMBER)
  @ResponseMessage('Bill retrieved successfully')
  @ApiSingleResponse(
    'Bill retrieved successfully',
    BillDataDto,
    '/api/v1/bills/:id',
  )
  async getBill(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('role') role: Role,
    @CurrentUser('meterId') meterId?: number,
  ) {
    const bill = await this.billsService.getBill(id);
    if (role === Role.MEMBER && bill.meterId !== meterId) {
      throw new NotFoundException('Bill not found');
    }
    return bill;
  }
}
