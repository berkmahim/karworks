import { redactPii } from './pii-redactor';

describe('redactPii', () => {
  it('returns empty text and zero counts for empty input', () => {
    const result = redactPii('');
    expect(result.text).toBe('');
    expect(result.counts).toEqual({
      emails: 0,
      phones: 0,
      streets: 0,
      postalCodes: 0,
    });
  });

  it('replaces a plain email with [EMAIL] and increments the counter', () => {
    const { text, counts } = redactPii(
      'Reach me at jane.doe@example.com any time.',
    );
    expect(text).toBe('Reach me at [EMAIL] any time.');
    expect(counts.emails).toBe(1);
  });

  it('redacts multiple emails on the same line', () => {
    const { text, counts } = redactPii('a@b.co or c+tag@d.io');
    expect(text).toBe('[EMAIL] or [EMAIL]');
    expect(counts.emails).toBe(2);
  });

  it('redacts an international phone number', () => {
    const { text, counts } = redactPii('Call +1 (415) 555-2671 today');
    expect(text).toContain('[PHONE]');
    expect(counts.phones).toBeGreaterThanOrEqual(1);
  });

  it('does NOT redact a short numeric run that is not a phone (e.g. "2 of 3")', () => {
    const { text, counts } = redactPii('Built 2 of 3 services on time.');
    expect(text).toBe('Built 2 of 3 services on time.');
    expect(counts.phones).toBe(0);
  });

  it('does NOT redact GitHub or LinkedIn URLs', () => {
    const input = 'Portfolio: github.com/jdoe and linkedin.com/in/jdoe';
    const { text } = redactPii(input);
    expect(text).toBe(input);
  });

  it('redacts a US-style street address', () => {
    const { text, counts } = redactPii('1234 Maple Street, Springfield');
    expect(text).toContain('[ADDRESS]');
    expect(counts.streets).toBe(1);
  });

  it('does not touch the candidate name', () => {
    const { text } = redactPii('Jane Doe — Senior Backend Engineer');
    expect(text).toContain('Jane Doe');
  });

  it('is idempotent — re-running returns the same output', () => {
    const original = 'Email me at j@x.com or call +44 20 7946 0958.';
    const once = redactPii(original).text;
    const twice = redactPii(once).text;
    expect(twice).toBe(once);
  });

  it('preserves dates and tech-stack tokens', () => {
    const input =
      'Worked at Stripe from 2019-2023 on Java 17, Postgres 14, Redis 7.';
    const { text } = redactPii(input);
    expect(text).toContain('Stripe');
    expect(text).toContain('Java 17');
    expect(text).toContain('Postgres 14');
    expect(text).toContain('Redis 7');
  });
});
