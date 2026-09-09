import { Controller, Post, Body,Get, UseGuards, Param, ParseIntPipe, Query, HttpStatus } from '@nestjs/common';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ApiSingleResponse } from 'src/common/decorators/api-response.decorator';
import { CreateBillResponseDto } from './dto/create-response-bill.dto';

@Controller('bills')
export class BillsController {
    constructor(
        private readonly billsService : BillsService,
    ){}

    @Post()
    @ApiSingleResponse('Bill created successfully', CreateBillResponseDto, '/api/v1/bills',
        HttpStatus.CREATED,
    )
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.OWNER)
    async createBill(
        @Body() dto : CreateBillDto,
    ){
        return this.billsService.createBill(dto)
    }

    @Get('all')
    @Roles(Role.OWNER)
    async getAllBills(
        @Query() dto : PaginationDto,
        ){
        return this.billsService.getAllBills(dto)
    }

    @Get(':id')
    @Roles(Role.OWNER, Role.MEMBER)
    async getBill(
        @Param('id', ParseIntPipe) id : number,
    ){
        return this.billsService.getBill(id)
    }
}
