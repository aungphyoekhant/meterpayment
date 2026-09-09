import { Controller, Post, Body, Get, Put, Param, UseGuards,Delete, Query } from '@nestjs/common';
import { MetersService } from './meters.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MemberLoginDto } from './dto/member-login.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { Role } from 'generated/prisma/enums';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { 
    ApiPaginatedResponse, 
    ApiSingleResponse
 } from 'src/common/decorators/api-response.decorator';
import { CreateMeterDataDto } from './dto/create-meter-response.dto';
import { HttpStatus } from '@nestjs/common';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { MemberLoginResponseDto } from './dto/member-login-response.dto';
import { CurrentUser } from '../auth/decorators/get-user.decorator';

@Controller('meters')

export class MetersController {
    constructor(
        private readonly metersService : MetersService
    ){}


    @Post('create')
    @ResponseMessage('Meter created successfully')
    @ApiSingleResponse(
        'Meter created successfully',
        CreateMeterDataDto,
        '/api/v1/meters',
        HttpStatus.CREATED,
    )
    async createMeter(
        @Body() dto : CreateMeterDto,
        @CurrentUser('id') userId : number
    ): Promise<CreateMeterDataDto>{
        return this.metersService.createMeter(dto, userId);
    }


    @Public()
    @Get('all')
    @ResponseMessage("Meters retrieved successfully")
    @ApiQuery({ type : PaginationDto })
    @ApiPaginatedResponse(
        'Meters retrieved successfully',
        CreateMeterDataDto,
        '/api/v1/meters'
    )
    @ApiOkResponse({
        description: 'Meters retrieved successfully',
        type: CreateMeterDataDto,
    })
    @Roles(Role.OWNER)
    async getMeters(
        @Query() dto : PaginationDto,
    ){
        return this.metersService.getMeters(dto)
    }


    @Get(':id')
    @ResponseMessage('Meter retrieved successfully')
    @ApiSingleResponse(
        'Meter retrieved successfully',
        CreateMeterDataDto,
        '/api/v1/meters',
        HttpStatus.OK,
    )
    async getMeter(
        @Param('id') id : number,
    ){
        return this.metersService.getMeter(id)
    }
    

    @Put(':id')
    @ResponseMessage('Meter updated successfully')
    @ApiSingleResponse(
        'Meter updated successfully',
        CreateMeterDataDto,
        '/api/v1/meters',
        HttpStatus.OK,
    )
    async updateMeter(
        @Param('id') id : number,
        @Body() dto : UpdateMeterDto,
    ){
        return this.metersService.updateMeter(id,dto)
    }


    @Delete(':id')
    @ResponseMessage('Meter deleted successfully')
    @ApiSingleResponse(
        'Meter deleted successfully',
        Object,
        '/api/v1/meters',
        HttpStatus.OK,
    )
    async deleteMeter(
        @Param('id') id : number,
    ){
        return this.metersService.deleteMeter(id)
    }


    @Post('login')
    @Public()
    @ResponseMessage('Meter login successful')
    @ApiSingleResponse(
        'Meter login successful',
        MemberLoginResponseDto,
        '/api/v1/meters/login',
        HttpStatus.OK,
    )
    async memberLogin(
        @Body() dto : MemberLoginDto,
    ){
        return this.metersService.memberLogin(dto)
    }
}
