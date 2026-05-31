import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CalendarProvider } from '@prisma/client';

export class CalendarConnectResponseDto {
  @ApiProperty()
  url: string;
}

export class CalendarConnectionResponseDto {
  @ApiProperty({ enum: CalendarProvider })
  provider: CalendarProvider;

  @ApiProperty()
  connected: boolean;

  @ApiPropertyOptional({ nullable: true })
  email: string | null;

  @ApiPropertyOptional({ nullable: true })
  calendarId: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt: Date | null;
}

export class CalendarCallbackQueryDto {
  @ApiProperty()
  @IsString()
  code: string;

  @ApiProperty()
  @IsString()
  state: string;
}

export class CalendarFreeBusyQueryDto {
  @ApiPropertyOptional({ enum: CalendarProvider })
  @IsOptional()
  @IsEnum(CalendarProvider)
  provider?: CalendarProvider;

  @ApiProperty()
  @IsDateString()
  from: string;

  @ApiProperty()
  @IsDateString()
  to: string;
}

export class CalendarBusySlotDto {
  @ApiProperty()
  start: string;

  @ApiProperty()
  end: string;
}

export class CalendarFreeBusyResponseDto {
  @ApiProperty({ enum: CalendarProvider })
  provider: CalendarProvider;

  @ApiProperty({ type: [CalendarBusySlotDto] })
  busy: CalendarBusySlotDto[];
}

export class CalendarProviderParamDto {
  @ApiProperty({ enum: CalendarProvider })
  @Transform(({ value }) => String(value).toUpperCase())
  @IsEnum(CalendarProvider)
  provider: CalendarProvider;
}
