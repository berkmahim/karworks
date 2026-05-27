-- Clerk organization-membership events can arrive before user.created.
-- Keep membership snapshots independent of the local User row so webhook
-- ordering never drops seat-tracking data.
ALTER TABLE "OrgMember" DROP CONSTRAINT IF EXISTS "OrgMember_clerkUserId_fkey";
