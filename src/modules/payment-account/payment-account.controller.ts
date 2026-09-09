import { Controller, Post, Body, UploadedFile, UseInterceptors, Get, Param, Patch, ParseIntPipe } from '@nestjs/common';
import { PaymentAccountService } from './payment-account.service';
import { CreatePaymentAccountDto } from './dto/create-payment-account.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { UpdatePaymentAccountDto } from './dto/update-payment-account.dto';

@Controller('payment-account')
export class PaymentAccountController {
    constructor(
        private readonly paymentAccountService : PaymentAccountService,
    ){}

    @Post()
    @UseInterceptors(FileInterceptor('qrImage'))
    async createPaymentAccount(
        @Body() dto : CreatePaymentAccountDto,
        @UploadedFile() file : Express.Multer.File,
    ){
        return this.paymentAccountService.createPaymentAccount(dto, file);
    }

    @Get()
    async getPaymentAccounts(){
        return this.paymentAccountService.getPaymentAccounts();
    }

    @Get(':id')
    async getPaymentAccount(
        @Param('id') id : number,
    ){
        return this.paymentAccountService.getPaymentAccount(id);
    }

    @Patch(':id')
    @UseInterceptors(FileInterceptor('qrImage'))
    async updatePaymentAccount(
        @Param('id', ParseIntPipe) id : number,
        @Body() dto : UpdatePaymentAccountDto,
        @UploadedFile() file? : Express.Multer.File,
    ){
        console.log("File:", file);
        console.log("Dto:", dto);
        return this.paymentAccountService.updatePaymentAccout(id, dto, file )
    }
}
