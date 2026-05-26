import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AtsProvider, IntegrationStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertAtsIntegrationDto {
  @ApiProperty({ enum: AtsProvider })
  @IsEnum(AtsProvider)
  provider: AtsProvider;

  @ApiPropertyOptional({ enum: IntegrationStatus })
  @IsOptional()
  @IsEnum(IntegrationStatus)
  status?: IntegrationStatus;

  @ApiPropertyOptional({
    description: 'External ATS workspace/account id, if available.',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  externalTenantId?: string;
}

export class AtsIntegrationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() clerkOrgId: string;
  @ApiProperty({ enum: AtsProvider }) provider: AtsProvider;
  @ApiProperty({ enum: IntegrationStatus }) status: IntegrationStatus;
  @ApiPropertyOptional({ nullable: true }) externalTenantId: string | null;
  @ApiPropertyOptional({ nullable: true }) lastSyncAt: Date | null;
  @ApiProperty() createdByUserId: string;
  @ApiPropertyOptional({ nullable: true }) updatedByUserId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
