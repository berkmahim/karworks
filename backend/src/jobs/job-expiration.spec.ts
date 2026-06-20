import {
  expirationFromPreset,
  isJobExpired,
  isJobOpen,
  type JobWithExpiration,
} from './job-expiration';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-06-20T12:00:00.000Z');

const job = (
  overrides: Partial<JobWithExpiration> = {},
): JobWithExpiration => ({
  status: 'ACTIVE',
  expiresAt: null,
  adminLocked: false,
  ...overrides,
});

describe('job-expiration', () => {
  describe('isJobOpen', () => {
    it('is open for an ACTIVE, unlocked posting with no expiry', () => {
      expect(isJobOpen(job(), NOW)).toBe(true);
    });

    it('is open when the expiry is still in the future', () => {
      expect(
        isJobOpen(job({ expiresAt: new Date(NOW.getTime() + DAY) }), NOW),
      ).toBe(true);
    });

    it('is closed once the expiry has passed (lazy expiration, status stays ACTIVE)', () => {
      expect(
        isJobOpen(job({ expiresAt: new Date(NOW.getTime() - HOUR) }), NOW),
      ).toBe(false);
    });

    it('treats the exact expiry instant as closed (gt, not gte)', () => {
      expect(isJobOpen(job({ expiresAt: new Date(NOW) }), NOW)).toBe(false);
    });

    it('is closed when the status is not ACTIVE', () => {
      expect(isJobOpen(job({ status: 'CLOSED' }), NOW)).toBe(false);
      expect(isJobOpen(job({ status: 'DRAFT' }), NOW)).toBe(false);
    });

    it('is closed when admin-locked, even if otherwise ACTIVE and unexpired', () => {
      expect(isJobOpen(job({ adminLocked: true }), NOW)).toBe(false);
      expect(
        isJobOpen(
          job({ adminLocked: true, expiresAt: new Date(NOW.getTime() + DAY) }),
          NOW,
        ),
      ).toBe(false);
    });
  });

  describe('isJobExpired', () => {
    it('is never expired without an expiry date', () => {
      expect(isJobExpired({ expiresAt: null }, NOW)).toBe(false);
    });

    it('is not expired while the expiry is in the future', () => {
      expect(
        isJobExpired({ expiresAt: new Date(NOW.getTime() + HOUR) }, NOW),
      ).toBe(false);
    });

    it('is expired at or after the expiry instant (lte)', () => {
      expect(isJobExpired({ expiresAt: new Date(NOW) }, NOW)).toBe(true);
      expect(
        isJobExpired({ expiresAt: new Date(NOW.getTime() - HOUR) }, NOW),
      ).toBe(true);
    });
  });

  describe('expirationFromPreset', () => {
    it('adds the preset number of days to the reference instant', () => {
      expect(expirationFromPreset('14d', NOW).getTime()).toBe(
        NOW.getTime() + 14 * DAY,
      );
      expect(expirationFromPreset('30d', NOW).getTime()).toBe(
        NOW.getTime() + 30 * DAY,
      );
      expect(expirationFromPreset('60d', NOW).getTime()).toBe(
        NOW.getTime() + 60 * DAY,
      );
      expect(expirationFromPreset('90d', NOW).getTime()).toBe(
        NOW.getTime() + 90 * DAY,
      );
    });

    it('produces a posting that reads as open right up to its preset expiry', () => {
      const expiresAt = expirationFromPreset('30d', NOW);
      expect(isJobOpen(job({ expiresAt }), NOW)).toBe(true);
      expect(isJobOpen(job({ expiresAt }), new Date(expiresAt.getTime()))).toBe(
        false,
      );
    });
  });
});
