import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { PaginationDto } from 'src/common/dto/pagination.dto';

@Controller('payments')

export class PaymentsController {
    constructor(
        private readonly paymentsService : PaymentsService,
    ){}

    @Get('total')
    async totalPayments(){
        return this.paymentsService.getTotalAmount()
    }

    @Get('meter/:id/total')
    async getMeterByIdTotalAmount(
        @Param('id') id : number,
    ){
        console.log("meterId : ", id)
        return this.paymentsService.getMeterByIdTotalAmount(id)
    }

    @Post()
    @UseInterceptors(FileInterceptor('transactionImage'))
    @UseGuards(JwtAuthGuard)
    async createPayment(
        @Body() dto: CreatePaymentDto,
        @UploadedFile() file: Express.Multer.File,
    ){
        return this.paymentsService.createPayment(dto, file)
    }

    @Get()
    async getPayments(
       @Query() dto : PaginationDto){
        return this.paymentsService.getPayments(dto)
    }

    @Get(':id')
    async getPayment(
        @Param('id') id : number,
    ){
        return this.paymentsService.getPayment(id)
    }

    @Patch(':id/approve')
    async approvePayment(
        @Param('id', ParseIntPipe) id : number,
    ){
        return this.paymentsService.approvePayment(id)
    }
    
}
