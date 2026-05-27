# Organization Membership and Seat Limits

`OrgMembersService` persists a local snapshot of Clerk organization membership
events. Clerk remains the source of truth for authentication, invitations, and
roles; the local table exists so karworks can show enterprise seat usage and
reason about recently revoked users.

`OrgMember.clerkUserId` intentionally does not foreign-key to `User.id`.
Clerk can deliver organization-membership events before `user.created`; keeping
the snapshot independent prevents webhook ordering from dropping seat data.

Handled Clerk events:

- `organizationMembership.created`
- `organizationMembership.updated`
- `organizationMembership.deleted`
- `organization.deleted`

Revocation is near-real-time rather than instant. The webhook removes the local
`OrgMember` row immediately, while Clerk organization claims disappear from the
member's session token on the next short token refresh. True session revocation
through Clerk's session API is intentionally out of scope for this milestone.

Seat limits are soft. `RecruiterOrgSettings.seatLimit` is nullable; `null`
means unlimited seats. The team page warns admins when `seatsUsed >= seatLimit`
but does not block Clerk invites.
