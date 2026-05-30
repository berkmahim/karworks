import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

export interface EmailAttachmentInput {
  filename: string;
  content: string;
  contentType: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  attachments?: EmailAttachmentInput[];
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /**
   * Send a transactional email when a provider is configured.
   *
   * Resend is the production transport for this milestone because it keeps
   * the backend dependency footprint low: the official API is a simple JSON
   * POST and `fetch` is already available in our Node runtime. In local dev,
   * CI, and preview environments without `RESEND_API_KEY`, this method is a
   * logged no-op so product flows never fail because email is missing.
   */
  async send(input: SendEmailInput): Promise<void> {
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      await this.sendViaResend(input, resendKey);
      return;
    }

    const smtpUrl = process.env.SMTP_URL;
    if (!smtpUrl) {
      this.logger.debug(
        `Email no-op: ${input.subject} -> ${input.to}. Configure RESEND_API_KEY or SMTP_URL to send.`,
      );
      return;
    }

    await this.sendViaSmtp(input, smtpUrl);
  }

  private async sendViaResend(
    input: SendEmailInput,
    apiKey: string,
  ): Promise<void> {
    const from =
      process.env.EMAIL_FROM ?? 'Karworks <notifications@karworks.ai>';
    let response: Response;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          ...(input.attachments?.length
            ? { attachments: input.attachments }
            : {}),
        }),
      });
    } catch (error) {
      this.logger.error('Resend email request failed', error);
      return;
    }

    if (!response.ok) {
      const body = await response.text();
      this.logger.error(
        `Resend rejected email to ${input.to} (${response.status}): ${body.slice(0, 500)}`,
      );
      return;
    }

    this.logger.log(`Email sent to ${input.to}: ${input.subject}`);
  }

  private async sendViaSmtp(
    input: SendEmailInput,
    smtpUrl: string,
  ): Promise<void> {
    const from =
      process.env.EMAIL_FROM ?? 'Karworks <notifications@karworks.ai>';
    try {
      const transport = nodemailer.createTransport(smtpUrl);
      await transport.sendMail({
        from,
        to: input.to,
        subject: input.subject,
        text: input.text,
        ...(input.attachments?.length
          ? {
              attachments: input.attachments.map((attachment) => ({
                filename: attachment.filename,
                content: attachment.content,
                contentType: attachment.contentType,
              })),
            }
          : {}),
      });
      this.logger.log(`SMTP email sent to ${input.to}: ${input.subject}`);
    } catch (error) {
      this.logger.error('SMTP email request failed', error);
    }
  }
}
