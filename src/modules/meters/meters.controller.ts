import {
  Controller,
  Post,
  Body,
  Get,
  Put,
  Param,
  ParseIntPipe,
  UseGuards,
  Delete,
  Query,
  Res,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  HttpStatus,
  HttpCode,
  Ip,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { MetersService } from './meters.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MemberLoginDto } from './dto/member-login.dto';
import { CardMemberLoginDto } from './dto/card-member-login.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { Role } from 'generated/prisma/enums';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Public } from '../auth/decorators/public.decorator';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { CreateMeterDataDto } from './dto/create-meter-response.dto';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { MemberLoginResponseDto } from './dto/member-login-response.dto';
import { MeterImportResponseDto } from './dto/meter-import-response.dto';
import { CurrentUser } from '../auth/decorators/get-user.decorator';

@Controller('meters')
export class MetersController {
  constructor(private readonly metersService: MetersService) {}

  @Get('export')
  @ApiOkResponse({
    description: 'Meters exported as an Excel spreadsheet',
    content: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  })
  async exportMeters(@Res() res: Response) {
    const fileBuffer = await this.metersService.exportMetersToExcel();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meters_export.xlsx"',
    );

    return res.send(fileBuffer);
  }

  @Post('import')
  @UseInterceptors(FileInterceptor('file'))
  @ResponseMessage('Excel import successful')
  @ApiSingleResponse(
    'Excel import successful',
    MeterImportResponseDto,
    '/api/v1/meters/import',
    HttpStatus.CREATED,
  )
  async importMeters(
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: 1024 * 1024 * 5 })],
      }),
    )
    file: Express.Multer.File,
    @CurrentUser('id') userId: number,
  ) {
    return await this.metersService.importMetersFromExcel(file.buffer, userId);
  }

  @Post('create')
  @ResponseMessage('Meter created successfully')
  @ApiSingleResponse(
    'Meter created successfully',
    CreateMeterDataDto,
    '/api/v1/meters',
    HttpStatus.CREATED,
  )
  async createMeter(
    @Body() dto: CreateMeterDto,
    @CurrentUser('id') userId: number,
  ): Promise<CreateMeterDataDto> {
    return this.metersService.createMeter(dto, userId);
  }

  @Get('all')
  @UseGuards(RolesGuard)
  @ResponseMessage('Meters retrieved successfully')
  @ApiQuery({ type: PaginationDto })
  @ApiPaginatedResponse(
    'Meters retrieved successfully',
    CreateMeterDataDto,
    '/api/v1/meters',
  )
  @Roles(Role.OWNER)
  async getMeters(@Query() dto: PaginationDto) {
    return this.metersService.getMeters(dto);
  }

  @Get(':id')
  @Roles(Role.OWNER, Role.MEMBER)
  @ResponseMessage('Meter retrieved successfully')
  @ApiSingleResponse(
    'Meter retrieved successfully',
    CreateMeterDataDto,
    '/api/v1/meters',
    HttpStatus.OK,
  )
  async getMeter(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('role') role: Role,
    @CurrentUser('meterId') meterId?: number,
  ) {
    if (role === Role.MEMBER && meterId !== id) {
      throw new NotFoundException('Meter not found');
    }
    return role === Role.MEMBER
      ? this.metersService.getMemberMeter(id)
      : this.metersService.getMeter(id);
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
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMeterDto,
  ) {
    return this.metersService.updateMeter(id, dto);
  }

  @Delete(':id')
  @ResponseMessage('Meter deleted successfully')
  @ApiSingleResponse(
    'Meter deleted successfully',
    Object,
    '/api/v1/meters',
    HttpStatus.OK,
  )
  async deleteMeter(@Param('id', ParseIntPipe) id: number) {
    return this.metersService.deleteMeter(id);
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
  async memberLogin(@Body() dto: MemberLoginDto, @Ip() ip: string) {
    return this.metersService.memberLogin(dto, ip);
  }

  @Post('card-login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Meter login successful')
  @ApiSingleResponse('Meter login successful', MemberLoginResponseDto, '/meters/card-login')
  async memberCardLogin(@Body() dto: CardMemberLoginDto, @Ip() ip: string) {
    return this.metersService.memberCardLogin(dto, ip);
  }

  @Post('connect-card')
  @Roles(Role.MEMBER)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('NFC wallet connected')
  async connectCard(
    @Body() dto: CardMemberLoginDto,
    @Ip() ip: string,
    @CurrentUser('meterId') meterId: number | undefined,
  ) {
    if (meterId === undefined) throw new NotFoundException('Meter not found');
    return this.metersService.memberCardLogin(dto, ip, meterId);
  }
}
