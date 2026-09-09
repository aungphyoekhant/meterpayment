import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { NotFoundException } from '@nestjs/common';
import { MemberLoginDto } from './dto/member-login.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateMeterDataDto } from './dto/create-meter-response.dto';

@Injectable()
export class MetersService {
    constructor(
        private readonly prisma : PrismaService
    ){}

    async createMeter(
        dto: CreateMeterDto,
        userId: number,
      ): Promise<CreateMeterDataDto> {
      
        try {
          const newMeter = await this.prisma.meter.create({
            data: {
              meterNumber: dto.meterNumber,
              memberName: dto.memberName,
              phone: dto.phone,
              address: dto.address,
              userId: userId,
            },
          });
      
          return newMeter as CreateMeterDataDto;
      
        } catch (error) {
          console.error('CREATE METER ERROR:', error);
          throw error;
        }
      }

    async getMeters(
        dto : PaginationDto,
    ){
        return paginate(this.prisma.meter, dto, {
            where : {
                status : 'ACTIVE',
            },
            orderBy : {
                createdAt : 'desc',
            }
        })
    }

    async getMeter(id: number){
        const meter = await this.prisma.meter.findUnique({
            where : { id : id},
            include : {
                readings : true,
                bills : true,
            }
        })

        return meter;
    }

    async updateMeter(id : number,dto : UpdateMeterDto){
        const updateMeter = await this.prisma.meter.update({
            where : { id : id },
            data : {
                meterNumber : dto.meterNumber,
                memberName : dto.memberName,
                phone : dto.phone,
                address : dto.address,
            },
        });

        return updateMeter;
    }

    async deleteMeter(id : number){

        const deleteMeter = await this.prisma.meter.delete({
            where : { id : id}
        })

        if (!deleteMeter) {
            throw new NotFoundException(`Meter with ID  not found`);
        }

        return deleteMeter;
    }

    async memberLogin(dto : MemberLoginDto): Promise<CreateMeterDataDto>{
        const meter = await this.prisma.meter.findFirst({
            where : {
                meterNumber : dto.meterNumber,
                phone : dto.phone,
            },
        })

        if(!meter){
            throw new NotFoundException(`Meter with ID  not found`);
        }

        return meter as CreateMeterDataDto;
    }
}
