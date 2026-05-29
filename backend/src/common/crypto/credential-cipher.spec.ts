import { encryptCredential, decryptCredential } from './credential-cipher';

describe('credential-cipher (AES-256-GCM)', () => {
  const ORIGINAL_KEY = process.env.ATS_CREDENTIAL_KEY;

  beforeEach(() => {
    process.env.ATS_CREDENTIAL_KEY = 'test-secret-please-rotate-in-prod';
  });

  afterAll(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.ATS_CREDENTIAL_KEY;
    else process.env.ATS_CREDENTIAL_KEY = ORIGINAL_KEY;
  });

  it('round-trips a credential string', () => {
    const secret = 'gh_token_abc123';
    const encrypted = encryptCredential(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptCredential(encrypted)).toBe(secret);
  });

  it('emits the versioned 4-part wire format', () => {
    const parts = encryptCredential('x').split(':');
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe('v1');
  });

  it('produces different ciphertext for the same plaintext (random IV)', () => {
    const a = encryptCredential('same');
    const b = encryptCredential('same');
    expect(a).not.toBe(b);
    expect(decryptCredential(a)).toBe('same');
    expect(decryptCredential(b)).toBe('same');
  });

  it('round-trips JSON credential blobs', () => {
    const blob = JSON.stringify({ apiKey: 'k', subdomain: 'acme' });
    expect(decryptCredential(encryptCredential(blob))).toBe(blob);
  });

  it('throws when ATS_CREDENTIAL_KEY is missing', () => {
    delete process.env.ATS_CREDENTIAL_KEY;
    expect(() => encryptCredential('x')).toThrow(/ATS_CREDENTIAL_KEY/);
  });

  it('rejects a malformed payload', () => {
    expect(() => decryptCredential('not-valid')).toThrow(/Malformed/);
  });

  it('rejects an unknown version prefix', () => {
    expect(() => decryptCredential('v9:a:b:c')).toThrow(/Unsupported/);
  });

  it('rejects a tampered ciphertext (auth tag mismatch)', () => {
    const encrypted = encryptCredential('secret');
    const parts = encrypted.split(':');
    // Flip the ciphertext segment.
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => decryptCredential(parts.join(':'))).toThrow();
  });

  it('fails to decrypt with a different key', () => {
    const encrypted = encryptCredential('secret');
    process.env.ATS_CREDENTIAL_KEY = 'a-totally-different-secret';
    expect(() => decryptCredential(encrypted)).toThrow();
  });
});
