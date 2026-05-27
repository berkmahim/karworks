import { Module } from '@nestjs/common';
import { OrgMembersService } from './org-members.service';

/**
 * Organization support module. Clerk owns organizations; this module stores
 * local membership snapshots needed for enterprise reporting and seat warnings.
 */
@Module({
  providers: [OrgMembersService],
  exports: [OrgMembersService],
})
export class OrgModule {}
