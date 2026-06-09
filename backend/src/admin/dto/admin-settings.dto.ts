import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class PlatformSettingViewDto {
  @ApiProperty({ example: 'visualAffectEnabled' })
  key: string;

  @ApiProperty({ example: 'boolean' })
  type: string;

  @ApiProperty({ example: 'Visual affect analysis' })
  label: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ example: false })
  value: boolean;

  @ApiProperty({
    example: false,
    description:
      'True when a DB override is set (else the env/default applies).',
  })
  overridden: boolean;
}

export class UpdateSettingDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  value: boolean;
}
