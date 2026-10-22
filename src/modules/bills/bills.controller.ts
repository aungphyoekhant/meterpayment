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
} from '@nestjs/common';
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
import { BillDataDto, BillListItemDto } from './dto/bill-response.dto';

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

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.OWNER, Role.MEMBER)
  @ResponseMessage('Bill retrieved successfully')
  @ApiSingleResponse(
    'Bill retrieved successfully',
    BillDataDto,
    '/api/v1/bills/:id',
  )
  async getBill(@Param('id', ParseIntPipe) id: number) {
    return this.billsService.getBill(id);
  }
}
