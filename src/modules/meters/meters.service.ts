import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "src/common/prisma/prisma.service";
import { CreateMeterDto } from "./dto/create-meter.dto";
import { UpdateMeterDto } from "./dto/update-meter.dto";
import { MemberLoginDto } from "./dto/member-login.dto";
import { PaginationDto } from "src/common/dto/pagination.dto";
import { paginate } from "src/common/utils/paginate.util";
import { CreateMeterDataDto } from "./dto/create-meter-response.dto";
import * as XLSX from "xlsx";

@Injectable()
export class MetersService {
  constructor(private readonly prisma: PrismaService) {}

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
      console.error("CREATE METER ERROR:", error);
      throw error;
    }
  }

  async getMeters(dto: PaginationDto) {
    return paginate(this.prisma.meter, dto, {
      where: {
        status: "ACTIVE",
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async getMeter(id: number) {
    const meter = await this.prisma.meter.findUnique({
      where: { id: id },
      include: {
        readings: true,
        bills: true,
      },
    });

    return meter;
  }

  async updateMeter(id: number, dto: UpdateMeterDto) {
    const updateMeter = await this.prisma.meter.update({
      where: { id: id },
      data: {
        meterNumber: dto.meterNumber,
        memberName: dto.memberName,
        phone: dto.phone,
        address: dto.address,
      },
    });

    return updateMeter;
  }

  async deleteMeter(id: number) {
    const deleteMeter = await this.prisma.meter.delete({
      where: { id: id },
    });

    if (!deleteMeter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    return deleteMeter;
  }

  async memberLogin(dto: MemberLoginDto): Promise<CreateMeterDataDto> {
    const meter = await this.prisma.meter.findFirst({
      where: {
        meterNumber: dto.meterNumber,
        phone: dto.phone,
      },
    });

    if (!meter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    return meter as CreateMeterDataDto;
  }

  async importMetersFromExcel(fileBuffer: Buffer, loggedInUserId?: number) {
    if (!fileBuffer) {
      throw new BadRequestException("Excel file upload needed");
    }

    try {
      const workbook = XLSX.read(fileBuffer, { type: "buffer" });
      const sheetName = workbook.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      if (!rawRows || rawRows.length === 0) {
        throw new BadRequestException("Excel File data not found");
      }

      const metersToInsert: any[] = []; 

      for (const row of rawRows as any[]) {
        const parsedUserId = Number(row.userId);
        let targetUserId: number;

        let user = !isNaN(parsedUserId)
          ? await this.prisma.user.findUnique({ where: { id: parsedUserId } })
          : null;

        if (!user) {
          user = await this.prisma.user.create({
            data: {
              name: String(row.memberName || "New User").trim(),
              email: row.phone
                ? `${row.phone}@meter.com`
                : `user_${Date.now()}@meter.com`,
              password: "defaultPassword123",
            },
          });
        }

        targetUserId = user.id;

        metersToInsert.push({
          meterNumber: String(row.meterNumber || "").trim(),
          memberName: String(row.memberName || "").trim(),
          phone: row.phone ? String(row.phone).trim() : null,
          address: row.address ? String(row.address).trim() : null,
          status: row.status
            ? (String(row.status).toUpperCase() as any)
            : "ACTIVE",
          role: row.role ? (String(row.role).toUpperCase() as any) : "MEMBER",
          userId: targetUserId,
        });
      }

      const result = await this.prisma.meter.createMany({
        data: metersToInsert,
        skipDuplicates: true,
      });

      return {
        message: "Excel import successfull",
        insertedCount: result.count,
      };
    } catch (error) {
      console.error("❌ EXCEL IMPORT ERROR:", error);
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        `Import Not successs: ${error?.message || "Unknown error"}`,
      );
    }
  }

  async exportMetersToExcel(): Promise<Buffer> {
    const meters = await this.prisma.meter.findMany({
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const exportData = meters.map((meter) => ({
      ID: meter.id,
      "Meter Number": meter.meterNumber,
      "Member Name": meter.memberName,
      Phone: meter.phone || "",
      Address: meter.address || "",
      Status: meter.status,
      Role: meter.role,
      "User ID": meter.userId,
      "User Name": meter.user?.name || "",
      "Created At": meter.createdAt.toISOString().split("T")[0],
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData); 

    worksheet["!cols"] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 20 },
      { wch: 15 },
      { wch: 30 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 20 },
      { wch: 15 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Meters");

    return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  }
}
