import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { EmailTemplate, RecruiterCommunicationType } from '@prisma/client';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const ORG_ID = 'org_abc';
const OTHER_ORG = 'org_other';
const USER_ID = 'user_recruiter';
const TEMPLATE_ID = '33333333-3333-3333-3333-333333333333';
const FIXED_DATE = new Date('2026-05-29T12:00:00.000Z');

function makeTemplate(overrides: Partial<EmailTemplate> = {}): EmailTemplate {
  return {
    id: TEMPLATE_ID,
    clerkOrgId: ORG_ID,
    createdByUserId: USER_ID,
    type: RecruiterCommunicationType.INVITE,
    name: 'Default invite',
    subject: 'Interview invitation: {{jobTitle}}',
    body: 'Hi {{candidateEmail}}, start here: {{link}}',
    isDefault: false,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

describe('EmailTemplatesService', () => {
  let service: EmailTemplatesService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailTemplatesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<EmailTemplatesService>(EmailTemplatesService);
    jest.clearAllMocks();
    mockReset(mockPrisma);
    mockPrisma.$transaction.mockImplementation(async (callback) =>
      callback(mockPrisma),
    );
  });

  describe('create', () => {
    it('persists a template scoped to the org and audits the write', async () => {
      mockPrisma.emailTemplate.create.mockResolvedValue(makeTemplate());

      const result = await service.create(ORG_ID, USER_ID, {
        type: RecruiterCommunicationType.INVITE,
        name: '  Default invite  ',
        subject: '  Interview invitation: {{jobTitle}}  ',
        body: '  Hi {{candidateEmail}}, start here: {{link}}  ',
      });

      expect(result.id).toBe(TEMPLATE_ID);
      expect(mockPrisma.emailTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_ID,
          createdByUserId: USER_ID,
          type: RecruiterCommunicationType.INVITE,
          name: 'Default invite',
          subject: 'Interview invitation: {{jobTitle}}',
          body: 'Hi {{candidateEmail}}, start here: {{link}}',
          isDefault: false,
        }),
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'email.template.create',
          targetType: 'EmailTemplate',
          targetId: TEMPLATE_ID,
        }),
      );
    });

    it('unsets the current default before creating a new default', async () => {
      mockPrisma.emailTemplate.create.mockResolvedValue(
        makeTemplate({ isDefault: true }),
      );

      await service.create(ORG_ID, USER_ID, {
        type: RecruiterCommunicationType.INVITE,
        name: 'Default invite',
        subject: 'Invitation',
        body: 'Body',
        isDefault: true,
      });

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.emailTemplate.updateMany).toHaveBeenCalledWith({
        where: {
          clerkOrgId: ORG_ID,
          type: RecruiterCommunicationType.INVITE,
          isDefault: true,
        },
        data: { isDefault: false },
      });
      expect(mockPrisma.emailTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ isDefault: true }),
      });
    });
  });

  describe('findAllForOrg', () => {
    it('lists org templates grouped by type and most recently updated', async () => {
      mockPrisma.emailTemplate.findMany.mockResolvedValue([makeTemplate()]);

      const result = await service.findAllForOrg(ORG_ID);

      expect(result).toHaveLength(1);
      expect(mockPrisma.emailTemplate.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_ID },
        orderBy: [{ type: 'asc' }, { updatedAt: 'desc' }],
      });
    });
  });

  describe('findOneForOrg', () => {
    it('returns the template when it belongs to the org', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(makeTemplate());

      const result = await service.findOneForOrg(TEMPLATE_ID, ORG_ID);

      expect(result.id).toBe(TEMPLATE_ID);
      expect(mockPrisma.emailTemplate.findFirst).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID, clerkOrgId: ORG_ID },
      });
    });

    it('throws NotFoundException for a foreign-org template', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.findOneForOrg(TEMPLATE_ID, OTHER_ORG),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates only provided fields and audits the change', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(makeTemplate());
      mockPrisma.emailTemplate.update.mockResolvedValue(
        makeTemplate({ name: 'Renamed' }),
      );

      await service.update(TEMPLATE_ID, ORG_ID, USER_ID, {
        name: '  Renamed  ',
        isDefault: false,
      });

      expect(mockPrisma.emailTemplate.update).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID },
        data: { name: 'Renamed', isDefault: false },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'email.template.update' }),
      );
    });

    it('unsets sibling defaults when a template becomes default', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(makeTemplate());
      mockPrisma.emailTemplate.update.mockResolvedValue(
        makeTemplate({ isDefault: true }),
      );

      await service.update(TEMPLATE_ID, ORG_ID, USER_ID, { isDefault: true });

      expect(mockPrisma.emailTemplate.updateMany).toHaveBeenCalledWith({
        where: {
          clerkOrgId: ORG_ID,
          type: RecruiterCommunicationType.INVITE,
          isDefault: true,
          id: { not: TEMPLATE_ID },
        },
        data: { isDefault: false },
      });
      expect(mockPrisma.emailTemplate.update).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID },
        data: { isDefault: true },
      });
    });

    it('rejects updates for a template outside the org', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.update(TEMPLATE_ID, OTHER_ORG, USER_ID, { name: 'x' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.emailTemplate.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an owned template and audits it', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(makeTemplate());
      mockPrisma.emailTemplate.delete.mockResolvedValue(makeTemplate());

      await service.remove(TEMPLATE_ID, ORG_ID, USER_ID);

      expect(mockPrisma.emailTemplate.delete).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'email.template.delete' }),
      );
    });

    it('rejects deletes for a foreign-org template', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.remove(TEMPLATE_ID, OTHER_ORG, USER_ID),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.emailTemplate.delete).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultForType', () => {
    it('returns the default template for a type', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(
        makeTemplate({ isDefault: true }),
      );

      const result = await service.getDefaultForType(
        ORG_ID,
        RecruiterCommunicationType.INVITE,
      );

      expect(result?.id).toBe(TEMPLATE_ID);
      expect(mockPrisma.emailTemplate.findFirst).toHaveBeenCalledWith({
        where: {
          clerkOrgId: ORG_ID,
          type: RecruiterCommunicationType.INVITE,
          isDefault: true,
        },
      });
    });

    it('returns null when no default exists', async () => {
      mockPrisma.emailTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.getDefaultForType(ORG_ID, RecruiterCommunicationType.REMINDER),
      ).resolves.toBeNull();
    });
  });

  describe('render', () => {
    it('substitutes repeated tokens in subject and body', () => {
      const result = service.render(
        {
          subject: '{{jobTitle}} interview for {{jobTitle}}',
          body: 'Hi {{candidateEmail}}, start {{jobTitle}} here: {{link}}',
        },
        {
          jobTitle: 'Frontend Engineer',
          candidateEmail: 'candidate@example.com',
          link: 'https://app.test/interview',
        },
      );

      expect(result.subject).toBe(
        'Frontend Engineer interview for Frontend Engineer',
      );
      expect(result.body).toBe(
        'Hi candidate@example.com, start Frontend Engineer here: https://app.test/interview',
      );
    });

    it('renders unknown tokens as empty strings', () => {
      const result = service.render(
        { subject: 'Hello {{missing}}', body: 'Known {{link}} {{unknown}}' },
        { link: 'https://app.test/interview' },
      );

      expect(result.subject).toBe('Hello ');
      expect(result.body).toBe('Known https://app.test/interview ');
    });
  });
});
