import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CreditsService } from './credits.service';
import {
  CreditBalanceDto,
  CreditTransactionsPageDto,
  ListTransactionsQueryDto,
} from './dto/credits.dto';

/**
 * Read-only wallet endpoints for the signed-in user. Every route is self-scoped
 * to the Clerk JWT subject — there is no way to read another user's wallet.
 */
@ApiTags('credits')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('credits')
export class CreditsController {
  constructor(private readonly credits: CreditsService) {}

  @Get('balance')
  @ApiOperation({ summary: 'Get the caller credit balance' })
  @ApiResponse({ status: 200, type: CreditBalanceDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  async getBalance(
    @Req() req: AuthenticatedRequest,
  ): Promise<CreditBalanceDto> {
    return { balance: await this.credits.getBalance(req.auth.sub) };
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'List the caller credit transactions (newest first)',
    description: 'Cursor-paginated ledger powering the billing history view.',
  })
  @ApiResponse({ status: 200, type: CreditTransactionsPageDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  listTransactions(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListTransactionsQueryDto,
  ): Promise<CreditTransactionsPageDto> {
    return this.credits.listTransactions(req.auth.sub, {
      limit: query.limit,
      cursor: query.cursor,
    });
  }
}
