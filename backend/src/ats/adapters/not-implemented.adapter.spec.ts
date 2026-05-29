import { AtsProvider } from '@prisma/client';
import { createAtsAdapter, GreenhouseAdapter } from './not-implemented.adapter';
import { AtsCandidatePayload } from '../ats-provider-client.interface';

describe('NotImplementedAtsAdapter + factory', () => {
  const ctx = { credentials: 'token', externalTenantId: null };
  const payload: AtsCandidatePayload = {
    sequentialInterviewId: 'flow1',
    candidateEmail: 'c@example.com',
    jobTitle: 'Engineer',
    overallScore: 70,
    flowStatus: 'COMPLETED',
    completedAt: new Date(),
  };

  // Greenhouse ships a real Harvest client (covered by greenhouse.adapter.spec);
  // the remaining providers still resolve to NOT_IMPLEMENTED stubs.
  const stubProviders = Object.values(AtsProvider).filter(
    (provider) => provider !== AtsProvider.GREENHOUSE,
  );

  it.each(stubProviders)(
    'builds a %s adapter that reports NOT_IMPLEMENTED',
    async (provider) => {
      const adapter = createAtsAdapter(provider, ctx);
      expect(adapter.provider).toBe(provider);

      const conn = await adapter.testConnection();
      expect(conn.ok).toBe(false);
      expect(conn.message).toMatch(/not implemented/i);
      expect(conn.message).toContain(provider);

      const push = await adapter.pushCandidate(payload);
      expect(push.ok).toBe(false);
      expect(push.externalId).toBeNull();
      expect(push.message).toMatch(/not implemented/i);
    },
  );

  it('builds a real GreenhouseAdapter for GREENHOUSE', () => {
    const adapter = createAtsAdapter(AtsProvider.GREENHOUSE, ctx);
    expect(adapter).toBeInstanceOf(GreenhouseAdapter);
    expect(adapter.provider).toBe(AtsProvider.GREENHOUSE);
  });
});
