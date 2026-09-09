import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreatePaymentAccountDto } from './dto/create-payment-account.dto';
import { S3Service } from '../s3/s3.service';
import { resolveTxt } from 'node:dns/promises';
import { UpdatePaymentAccountDto } from './dto/update-payment-account.dto';

@Injectable()
export class PaymentAccountService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly s3Service: S3Service,
    ){}

    async createPaymentAccount(dto : CreatePaymentAccountDto, file : Express.Multer.File){

        if(!file){
            throw new BadRequestException('QR image file is required');
        }

        const qrImageKey = await this.s3Service.uploadFile(file);

        console.log("QR Image Key : ", qrImageKey);

        if (qrImageKey) {
            const url = await this.s3Service.getPresignedUrl(qrImageKey);
            console.log("URL:", url);
          }

        const paymentAccount = await this.prisma.paymentAccount.create({
            data : {
                paymentMethod : dto.paymentMethod,
                accountName: dto.accountName,
                accountNumber: dto.accountNumber,
                qrImageKey: qrImageKey,
            }
        })

        return paymentAccount;
    }

    async getPaymentAccounts(){
        const paymentAccounts = await this.prisma.paymentAccount.findMany({
            where : {
                isActive : true,
            }
        });

        return paymentAccounts;
    }

    async getPaymentAccount(id : number){
        const paymentAccount = await this.prisma.paymentAccount.findUnique({
            where : { id : id},
        })

        return paymentAccount;
    }

    async updatePaymentAccout(
        id : number, 
        dto : UpdatePaymentAccountDto,
        file? : Express.Multer.File,
     ){

        const paymentAccount = await this.prisma.paymentAccount.findUnique({
                where : { id : id},
            })
    
            if(!paymentAccount){
                throw new BadRequestException('Payment account not found');
            }
    
            let qrImageKey = paymentAccount.qrImageKey;
    
            if(file){
                if(paymentAccount.qrImageKey){
                    await this.s3Service.deleteFile(paymentAccount.qrImageKey);
                }
                qrImageKey = await this.s3Service.uploadFile(file);
    
            }
    
            const updatedPaymentAccount = await this.prisma.paymentAccount.update({
                where : { id : id},
                data : {
                    paymentMethod : dto.paymentMethod,
                    accountName: dto.accountName,
                    accountNumber: dto.accountNumber,
                    qrImageKey: qrImageKey,
                }
            })
    
            return updatedPaymentAccount;
    }

}
