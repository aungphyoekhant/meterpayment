import { ApiExtraModels, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateMeterDataDto } from './create-meter-response.dto';

/**
 * The member login endpoint returns the matched meter record, so the
 * response carries the full meter shape.
 */
@ApiExtraModels(CreateMeterDataDto)
export class MemberLoginResponseDto extends CreateMeterDataDto {
  @ApiProperty({ description: 'Access token scoped to this meter' })
  accessToken!: string;

  @ApiPropertyOptional()
  canPayWithNfcWallet?: boolean;
}
