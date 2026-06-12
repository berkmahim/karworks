import { findProductionEnvProblems, resolveCorsOrigin } from './production-env';

const PROD_OK: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://prod',
  CLERK_SECRET_KEY: 'sk_live_x',
  FRONTEND_URL: 'https://app.karworks.com',
  REDIS_URL: 'redis://prod-redis:6379',
  GOOGLE_GEMINI_API_KEY: 'gemini-key',
  CLERK_WEBHOOK_SECRET: 'whsec_x',
  ATS_CREDENTIAL_KEY: 'ats-key',
  RESEND_API_KEY: 're_x',
};

describe('findProductionEnvProblems', () => {
  it('returns no problems for a fully-configured production env', () => {
    expect(findProductionEnvProblems({ ...PROD_OK })).toEqual([]);
  });

  it('returns no problems in development even when nothing is set', () => {
    expect(findProductionEnvProblems({ NODE_ENV: 'development' })).toEqual([]);
  });

  it('flags missing required vars', () => {
    const env = { ...PROD_OK };
    delete env.DATABASE_URL;
    delete env.REDIS_URL;
    const problems = findProductionEnvProblems(env);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('DATABASE_URL');
    expect(problems[0]).toContain('REDIS_URL');
  });

  it('refuses to boot production with EVAL_FAKE=1', () => {
    const env = { ...PROD_OK, EVAL_FAKE: '1' };
    const problems = findProductionEnvProblems(env);
    expect(problems.some((p) => p.includes('EVAL_FAKE'))).toBe(true);
  });

  it('requires ATS_CREDENTIAL_KEY in production', () => {
    const env = { ...PROD_OK };
    delete env.ATS_CREDENTIAL_KEY;
    const problems = findProductionEnvProblems(env);
    expect(problems.some((p) => p.includes('ATS_CREDENTIAL_KEY'))).toBe(true);
  });

  it('flags whitespace-only required vars as missing', () => {
    const env = { ...PROD_OK, CLERK_SECRET_KEY: '   ' };
    const problems = findProductionEnvProblems(env);
    expect(problems.some((p) => p.includes('CLERK_SECRET_KEY'))).toBe(true);
  });

  it('requires at least one email transport', () => {
    const env = { ...PROD_OK };
    delete env.RESEND_API_KEY;
    delete env.SMTP_URL;
    const problems = findProductionEnvProblems(env);
    expect(
      problems.some(
        (p) => p.includes('email transport') && p.includes('RESEND_API_KEY'),
      ),
    ).toBe(true);
  });

  it('accepts SMTP_URL as the email transport when RESEND_API_KEY is unset', () => {
    const env = { ...PROD_OK };
    delete env.RESEND_API_KEY;
    env.SMTP_URL = 'smtp://relay.example.com:587';
    expect(findProductionEnvProblems(env)).toEqual([]);
  });

  it('rejects a localhost FRONTEND_URL in production', () => {
    const env = { ...PROD_OK, FRONTEND_URL: 'http://localhost:3001' };
    const problems = findProductionEnvProblems(env);
    expect(
      problems.some(
        (p) => p.includes('FRONTEND_URL') && p.includes('localhost'),
      ),
    ).toBe(true);
  });

  it('rejects 127.0.0.1 and wildcard FRONTEND_URL', () => {
    expect(
      findProductionEnvProblems({
        ...PROD_OK,
        FRONTEND_URL: 'http://127.0.0.1',
      }).some((p) => p.includes('FRONTEND_URL')),
    ).toBe(true);
    expect(
      findProductionEnvProblems({
        ...PROD_OK,
        FRONTEND_URL: '*',
      }).some((p) => p.includes('FRONTEND_URL')),
    ).toBe(true);
  });
});

describe('resolveCorsOrigin', () => {
  it('returns a string for a single origin', () => {
    expect(resolveCorsOrigin({ FRONTEND_URL: 'https://app.x.com' })).toBe(
      'https://app.x.com',
    );
  });

  it('returns an array for comma-separated origins', () => {
    expect(
      resolveCorsOrigin({
        FRONTEND_URL: 'https://app.x.com, https://admin.x.com',
      }),
    ).toEqual(['https://app.x.com', 'https://admin.x.com']);
  });

  it('falls back to the localhost dev origin when FRONTEND_URL is unset', () => {
    expect(resolveCorsOrigin({})).toBe('http://localhost:3001');
  });
});
