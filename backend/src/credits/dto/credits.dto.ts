import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { CreditTxnReason } from '@prisma/client';

export class CreditBalanceDto {
  @ApiProperty({ example: 50, description: 'Current credit balance.' })
  balance: number;
}

export class CreditTransactionDto {
  @ApiProperty()
  id: string;

  @ApiProperty({
    example: -10,
    description: 'Signed: positive = grant, negative = spend.',
  })
  amount: number;

  @ApiProperty({ enum: CreditTxnReason })
  reason: CreditTxnReason;

  @ApiProperty({
    example: 40,
    description: 'Balance immediately after this row.',
  })
  balanceAfter: number;

  @ApiProperty({ nullable: true, type: String, example: 'interview' })
  referenceType: string | null;

  @ApiProperty({ nullable: true, type: String })
  referenceId: string | null;

  @ApiProperty()
  createdAt: Date;
}

export class CreditTransactionsPageDto {
  @ApiProperty({ type: [CreditTransactionDto] })
  items: CreditTransactionDto[];

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Cursor for the next page, or null when there are no more.',
  })
  nextCursor: string | null;
}

export class ListTransactionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Id of the last row from the previous page.',
  })
  @IsOptional()
  @IsString()
  cursor?: string;
}
