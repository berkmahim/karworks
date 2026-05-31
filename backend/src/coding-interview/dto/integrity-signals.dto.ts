import { ApiProperty } from '@nestjs/swagger';

export class CodingIntegritySignalsDto {
  @ApiProperty({ enum: ['low', 'medium', 'high'] })
  riskLevel: 'low' | 'medium' | 'high';

  @ApiProperty({ type: [String] })
  flags: string[];

  @ApiProperty()
  pasteCount: number;

  @ApiProperty()
  pastedChars: number;

  @ApiProperty()
  largestPasteChars: number;

  @ApiProperty({ example: 0.42 })
  pastedRatio: number;

  @ApiProperty()
  blurCount: number;

  @ApiProperty()
  blurMs: number;

  @ApiProperty()
  tabSwitches: number;
}
