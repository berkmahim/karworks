import { EmailService } from './email.service';
import nodemailer from 'nodemailer';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(),
  },
}));

describe('EmailService', () => {
  const ORIGINAL_ENV = process.env;
  const ORIGINAL_FETCH = global.fetch;

  let service: EmailService;

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    global.fetch = ORIGINAL_FETCH;
    service = new EmailService();
    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    global.fetch = ORIGINAL_FETCH;
  });

  it('no-ops when no provider is configured', async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_URL;
    global.fetch = jest.fn();

    await service.send({
      to: 'recruiter@example.com',
      subject: 'Test',
      text: 'Hello',
    });

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends through Resend when RESEND_API_KEY is configured', async () => {
    process.env.RESEND_API_KEY = 'resend_test_key';
    process.env.EMAIL_FROM = 'Karworks <noreply@example.com>';
    global.fetch = jest
      .fn()
      .mockResolvedValue(new Response('{}', { status: 200 }));

    await service.send({
      to: 'recruiter@example.com',
      subject: 'Candidate completed',
      text: 'Review the scorecard.',
    });

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer resend_test_key',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Karworks <noreply@example.com>',
          to: 'recruiter@example.com',
          subject: 'Candidate completed',
          text: 'Review the scorecard.',
        }),
      }),
    );
  });

  it('passes calendar attachments through Resend', async () => {
    process.env.RESEND_API_KEY = 'resend_test_key';
    global.fetch = jest
      .fn()
      .mockResolvedValue(new Response('{}', { status: 200 }));

    await service.send({
      to: 'candidate@example.com',
      subject: 'Interview scheduled',
      text: 'Calendar invite attached.',
      attachments: [
        {
          filename: 'interview.ics',
          content: 'BEGIN:VCALENDAR',
          contentType: 'text/calendar; charset=utf-8; method=REQUEST',
        },
      ],
    });

    const body = JSON.parse(
      jest.mocked(global.fetch).mock.calls[0][1]?.body as string,
    ) as { attachments: Array<{ filename: string; contentType: string }> };
    expect(body.attachments).toEqual([
      {
        filename: 'interview.ics',
        content: 'BEGIN:VCALENDAR',
        contentType: 'text/calendar; charset=utf-8; method=REQUEST',
      },
    ]);
  });

  it('does not throw when Resend rejects a request', async () => {
    process.env.RESEND_API_KEY = 'resend_test_key';
    global.fetch = jest
      .fn()
      .mockResolvedValue(new Response('bad request', { status: 400 }));

    await expect(
      service.send({
        to: 'recruiter@example.com',
        subject: 'Candidate completed',
        text: 'Review the scorecard.',
      }),
    ).resolves.toBeUndefined();
  });

  it('sends through SMTP when only SMTP_URL is configured', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.SMTP_URL = 'smtp://localhost:1025';
    process.env.EMAIL_FROM = 'Karworks <smtp@example.com>';
    const sendMail = jest.fn().mockResolvedValue({});
    jest.mocked(nodemailer.createTransport).mockReturnValue({
      sendMail,
    } as never);

    await service.send({
      to: 'candidate@example.com',
      subject: 'Results ready',
      text: 'Your results are ready.',
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      'smtp://localhost:1025',
    );
    expect(sendMail).toHaveBeenCalledWith({
      from: 'Karworks <smtp@example.com>',
      to: 'candidate@example.com',
      subject: 'Results ready',
      text: 'Your results are ready.',
    });
  });

  it('passes calendar attachments through SMTP', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.SMTP_URL = 'smtp://localhost:1025';
    const sendMail = jest.fn().mockResolvedValue({});
    jest.mocked(nodemailer.createTransport).mockReturnValue({
      sendMail,
    } as never);

    await service.send({
      to: 'candidate@example.com',
      subject: 'Interview scheduled',
      text: 'Calendar invite attached.',
      attachments: [
        {
          filename: 'interview.ics',
          content: 'BEGIN:VCALENDAR',
          contentType: 'text/calendar; charset=utf-8; method=REQUEST',
        },
      ],
    });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        attachments: [
          {
            filename: 'interview.ics',
            content: 'BEGIN:VCALENDAR',
            contentType: 'text/calendar; charset=utf-8; method=REQUEST',
          },
        ],
      }),
    );
  });
});
