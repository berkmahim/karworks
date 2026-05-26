import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { JobExpirationEmailService } from './job-expiration-email.service';

const prisma = mockDeep<PrismaService>();
const email = mock<EmailService>();

describe('JobExpirationEmailService', () => {
  let service: JobExpirationEmailService;

  beforeEach(() => {
    mockReset(prisma);
    mockReset(email);
    email.send.mockResolvedValue(undefined);
    service = new JobExpirationEmailService(prisma, email);
  });

  it('emails recruiters for active jobs expiring in the sweep window', async () => {
    prisma.jobPosting.findMany.mockResolvedValue([
      {
        id: 'job_soon',
        title: 'Frontend Engineer',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        recruiter: { email: 'recruiter@example.com' },
      },
    ] as never);

    await service.sendDailyExpirationDigest();

    expect(prisma.jobPosting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'ACTIVE',
          expiresAt: expect.objectContaining({
            gte: expect.any(Date),
            lte: expect.any(Date),
          }),
        }),
      }),
    );
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'recruiter@example.com',
        subject: 'Job expires soon: Frontend Engineer',
      }),
    );
  });

  it('uses the expired subject for jobs already past their expiry', async () => {
    prisma.jobPosting.findMany.mockResolvedValue([
      {
        id: 'job_expired',
        title: 'Backend Engineer',
        expiresAt: new Date(Date.now() - 60 * 60 * 1000),
        recruiter: { email: 'recruiter@example.com' },
      },
    ] as never);

    await service.sendDailyExpirationDigest();

    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Job expired: Backend Engineer',
      }),
    );
  });
});
