import { getDisplayName, getUserRole, normalizeUserRole } from '@/lib/user';
import type { ClerkUserLike } from '@/lib/user';

// ---------------------------------------------------------------------------
// getDisplayName
// ---------------------------------------------------------------------------

describe('getDisplayName', () => {
  it('returns firstName when present', () => {
    const user: ClerkUserLike = { firstName: 'Alice' };
    expect(getDisplayName(user)).toBe('Alice');
  });

  it('returns capitalized email prefix when firstName is absent', () => {
    const user: ClerkUserLike = {
      emailAddresses: [{ emailAddress: 'john.doe@example.com' }],
    };
    expect(getDisplayName(user)).toBe('John.doe');
  });

  it('capitalizes a simple email prefix correctly', () => {
    const user: ClerkUserLike = {
      emailAddresses: [{ emailAddress: 'alice@acme.io' }],
    };
    expect(getDisplayName(user)).toBe('Alice');
  });

  it('prefers firstName over email when both are present', () => {
    const user: ClerkUserLike = {
      firstName: 'Bob',
      emailAddresses: [{ emailAddress: 'someone@example.com' }],
    };
    expect(getDisplayName(user)).toBe('Bob');
  });

  it('returns "User" when firstName is null and no email exists', () => {
    const user: ClerkUserLike = { firstName: null };
    expect(getDisplayName(user)).toBe('User');
  });

  it('returns "User" when the user object is null', () => {
    expect(getDisplayName(null)).toBe('User');
  });

  it('returns "User" when emailAddresses array is empty', () => {
    const user: ClerkUserLike = { emailAddresses: [] };
    expect(getDisplayName(user)).toBe('User');
  });

  it('handles a single-character email prefix', () => {
    const user: ClerkUserLike = {
      emailAddresses: [{ emailAddress: 'a@b.com' }],
    };
    expect(getDisplayName(user)).toBe('A');
  });

  it('handles numeric email prefix', () => {
    const user: ClerkUserLike = {
      emailAddresses: [{ emailAddress: '123@example.com' }],
    };
    // charAt(0).toUpperCase() of "1" is "1" — no crash, deterministic output
    expect(getDisplayName(user)).toBe('123');
  });
});

// ---------------------------------------------------------------------------
// getUserRole
// ---------------------------------------------------------------------------

describe('getUserRole', () => {
  it('returns "CANDIDATE" for a user with CANDIDATE role', () => {
    const user: ClerkUserLike = {
      publicMetadata: { role: 'CANDIDATE' },
    };
    expect(getUserRole(user)).toBe('CANDIDATE');
  });

  it('returns "RECRUITER" for a user with RECRUITER role', () => {
    const user: ClerkUserLike = {
      publicMetadata: { role: 'RECRUITER' },
    };
    expect(getUserRole(user)).toBe('RECRUITER');
  });

  it('returns null when publicMetadata has no role', () => {
    const user: ClerkUserLike = { publicMetadata: {} };
    expect(getUserRole(user)).toBeNull();
  });

  it('returns null when publicMetadata is absent', () => {
    const user: ClerkUserLike = {};
    expect(getUserRole(user)).toBeNull();
  });

  it('returns null for an unrecognised role string', () => {
    const user: ClerkUserLike = {
      publicMetadata: { role: 'ADMIN' },
    };
    expect(getUserRole(user)).toBeNull();
  });

  it('returns null for a lowercase role (case-sensitive contract)', () => {
    const user: ClerkUserLike = {
      publicMetadata: { role: 'candidate' },
    };
    expect(getUserRole(user)).toBeNull();
  });

  it('returns null when user is null', () => {
    expect(getUserRole(null)).toBeNull();
  });

  it('returns null when role is a number (type guard)', () => {
    const user: ClerkUserLike = {
      publicMetadata: { role: 42 },
    };
    expect(getUserRole(user)).toBeNull();
  });
});

describe('normalizeUserRole', () => {
  it('accepts a candidate role from any trusted source', () => {
    expect(normalizeUserRole('CANDIDATE')).toBe('CANDIDATE');
  });

  it('accepts a recruiter role from any trusted source', () => {
    expect(normalizeUserRole('RECRUITER')).toBe('RECRUITER');
  });

  it('rejects unknown or malformed role values', () => {
    expect(normalizeUserRole('candidate')).toBeNull();
    expect(normalizeUserRole('ADMIN')).toBeNull();
    expect(normalizeUserRole(undefined)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// RBAC routing logic (mirrors what dashboard/recruiter layouts do)
// ---------------------------------------------------------------------------

describe('RBAC routing logic', () => {
  /**
   * The layout files use: if (role === "RECRUITER") redirect("/recruiter")
   * These tests document the expected redirect decisions without importing
   * Next.js server functions (which cannot run in Jest).
   */

  function resolveRedirect(
    user: ClerkUserLike | null,
    currentSection: 'dashboard' | 'recruiter',
  ): string | null {
    const role = getUserRole(user);
    if (currentSection === 'dashboard' && role === 'RECRUITER') return '/recruiter';
    if (currentSection === 'recruiter' && role === 'CANDIDATE') return '/dashboard';
    return null; // no redirect
  }

  it('redirects a RECRUITER away from /dashboard to /recruiter', () => {
    const user: ClerkUserLike = { publicMetadata: { role: 'RECRUITER' } };
    expect(resolveRedirect(user, 'dashboard')).toBe('/recruiter');
  });

  it('redirects a CANDIDATE away from /recruiter to /dashboard', () => {
    const user: ClerkUserLike = { publicMetadata: { role: 'CANDIDATE' } };
    expect(resolveRedirect(user, 'recruiter')).toBe('/dashboard');
  });

  it('does not redirect a CANDIDATE on /dashboard', () => {
    const user: ClerkUserLike = { publicMetadata: { role: 'CANDIDATE' } };
    expect(resolveRedirect(user, 'dashboard')).toBeNull();
  });

  it('does not redirect a RECRUITER on /recruiter', () => {
    const user: ClerkUserLike = { publicMetadata: { role: 'RECRUITER' } };
    expect(resolveRedirect(user, 'recruiter')).toBeNull();
  });

  it('does not redirect a user with no role (onboarding limbo)', () => {
    const user: ClerkUserLike = { publicMetadata: {} };
    expect(resolveRedirect(user, 'dashboard')).toBeNull();
    expect(resolveRedirect(user, 'recruiter')).toBeNull();
  });

  it('does not redirect a null user', () => {
    expect(resolveRedirect(null, 'dashboard')).toBeNull();
    expect(resolveRedirect(null, 'recruiter')).toBeNull();
  });
});
