export class MeterExcelRowDto {
  meterNumber: string;
  memberName: string;
  phone?: string;
  address?: string;
  status?: 'ACTIVE' | 'INACTIVE';
  role?: 'OWNER' | 'MEMBER';
  userId: number;
}