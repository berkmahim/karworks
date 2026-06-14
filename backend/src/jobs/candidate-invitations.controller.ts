import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CandidateInvitationDto } from './dto/job-invitation.dto';
import { JobsService } from './jobs.service';

@ApiTags('candidate-invitations')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('candidate/invitations')
export class CandidateInvitationsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @ApiOperation({
    summary: 'List private job invitations for the signed-in candidate',
  })
  @ApiResponse({ status: 200, type: [CandidateInvitationDto] })
  list(@Req() req: AuthenticatedRequest): Promise<CandidateInvitationDto[]> {
    return this.jobs.listCandidateInvitations(req.auth.sub);
  }
}
