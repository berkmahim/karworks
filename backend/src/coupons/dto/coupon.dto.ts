import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsISO8601,
  IsBoolean,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  MaxLength,
} from 'class-validator';

export class RedeemCouponDto {
  @ApiProperty({
    example: 'WELCOME50',
    description: 'The coupon code to redeem.',
  })
  @IsString()
  @Length(1, 64)
  code: string;
}

export class RedeemResultDto {
  @ApiProperty({ example: 50 })
  creditsGranted: number;

  @ApiProperty({ example: 90, description: 'Balance after redemption.' })
  balance: number;
}

export class CreateCouponDto {
  @ApiPropertyOptional({
    description:
      'Optional explicit code. Omit to auto-generate a high-entropy code.',
    example: 'LAUNCH2026',
  })
  @IsOptional()
  @IsString()
  @Length(4, 64)
  code?: string;

  @ApiProperty({ example: 50, description: 'Credits granted per redemption.' })
  @IsInt()
  @IsPositive()
  @Max(1_000_000)
  credits: number;

  @ApiPropertyOptional({
    description:
      'Total redemptions allowed across all users. Omit = unlimited.',
    example: 100,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  maxRedemptions?: number;

  @ApiPropertyOptional({
    description: 'ISO expiry timestamp. Omit = no expiry.',
  })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Internal note (campaign name, etc.).' })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}

export class UpdateCouponDto {
  @ApiPropertyOptional({
    description:
      'Total redemptions allowed across all users. Must be >= current redemptions.',
    example: 250,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  maxRedemptions?: number;

  @ApiPropertyOptional({
    description: 'ISO expiry timestamp. Null/omit leaves the current value.',
  })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Internal note (campaign name, etc.).' })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;

  @ApiPropertyOptional({
    description: 'Activate or deactivate the coupon.',
  })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CouponResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'WELCOME50' })
  code: string;

  @ApiProperty({ example: 50 })
  credits: number;

  @ApiProperty({ nullable: true, type: Number })
  maxRedemptions: number | null;

  @ApiProperty({ example: 12 })
  redemptionCount: number;

  @ApiProperty({ nullable: true, type: String })
  expiresAt: Date | null;

  @ApiProperty()
  active: boolean;

  @ApiProperty({ nullable: true, type: String })
  note: string | null;

  @ApiProperty()
  createdAt: Date;
}
