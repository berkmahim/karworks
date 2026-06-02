/**
 * E2E candidate seed. Upserts the Clerk test user as a CANDIDATE with a basic
 * profile so the interview-generation + evaluation pipeline has enough signal
 * to run during the Playwright happy-path test.
 *
 * Idempotent: safe to run before every E2E pass. Driven entirely by env so no
 * real identities are committed:
 *   - E2E_CLERK_USER_ID    the Clerk `sub` of your test user (e.g. user_2ab...)
 *   - E2E_CLERK_USER_EMAIL that user's email
 *
 * Run against the TEST database only:
 *   DATABASE_URL=<test-db> E2E_CLERK_USER_ID=... E2E_CLERK_USER_EMAIL=... \
 *     npx ts-node prisma/e2e-seed.ts
 */
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const id = process.env.E2E_CLERK_USER_ID;
  const email = process.env.E2E_CLERK_USER_EMAIL;
  if (!id || !email) {
    throw new Error(
      'E2E_CLERK_USER_ID and E2E_CLERK_USER_EMAIL must be set to seed the E2E candidate.',
    );
  }

  await prisma.user.upsert({
    where: { id },
    update: { email, role: UserRole.CANDIDATE },
    create: {
      id,
      email,
      role: UserRole.CANDIDATE,
      targetRole: 'Backend Engineer',
      techStack: ['TypeScript', 'Node.js', 'PostgreSQL'],
      experienceLevel: 'Mid',
      interviewType: 'Technical',
      interviewLanguage: 'English',
    },
  });

  console.log(`E2E candidate seeded: ${id}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
