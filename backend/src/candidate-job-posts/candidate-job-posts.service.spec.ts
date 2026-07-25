import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CandidateJobPost, InterviewDifficulty } from '@prisma/client';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { CandidateJobPostsService } from './candidate-job-posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { SequentialInterviewService } from '../sequential-interview/sequential-interview.service';

const CANDIDATE_ID = 'user_candidate';
const POST_ID = '77777777-7777-7777-7777-777777777777';
const FLOW_ID = '88888888-8888-8888-8888-888888888888';
const SOURCE = `
Senior Frontend Engineer at Acme
Responsibilities
- Build React and TypeScript user interfaces for customer-facing workflows.
- Collaborate with designers and backend engineers.
Requirements
- React, TypeScript, Next.js, REST, PostgreSQL
- Strong communication and ownership
Nice to have
- AWS and Docker experience
English required
`;

function makePost(overrides: Partial<CandidateJobPost> = {}): CandidateJobPost {
  return {
    id: POST_ID,
    candidateId: CANDIDATE_ID,
    name: 'Senior Frontend Engineer · Acme',
    sourceText: SOURCE,
    jobTitle: 'Senior Frontend Engineer at Acme',
    companyName: 'Acme',
    seniority: InterviewDifficulty.SENIOR,
    requiredSkills: ['TypeScript', 'React', 'Next.js'],
    niceToHaveSkills: ['Docker', 'AWS'],
    responsibilities: ['Build React and TypeScript user interfaces.'],
    technologies: ['TypeScript', 'React', 'Next.js', 'Docker', 'AWS'],
    languageRequirements: ['English'],
    softSkills: ['communication', 'ownership'],
    matchScore: 60,
    skillGaps: ['Next.js', 'AWS'],
    preparationRoadmap: ['Review Next.js fundamentals.'],
    lastSequentialInterviewId: null,
    createdAt: new Date('2026-05-30T00:00:00.000Z'),
    updatedAt: new Date('2026-05-30T00:00:00.000Z'),
    ...overrides,
  };
}

describe('CandidateJobPostsService', () => {
  let service: CandidateJobPostsService;
  const prisma = mockDeep<PrismaService>();
  const sequential = mock<SequentialInterviewService>();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CandidateJobPostsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SequentialInterviewService, useValue: sequential },
      ],
    }).compile();
    service = module.get(CandidateJobPostsService);
  });

  afterEach(() => {
    mockReset(prisma);
    mockReset(sequential);
  });

  it('analyzes and saves an external job post', async () => {
    prisma.user.findUnique.mockResolvedValue({
      techStack: ['React', 'TypeScript'],
      targetRole: 'Frontend Engineer',
      cvText: null,
    });
    prisma.candidateJobPost.create.mockResolvedValue(makePost());

    const result = await service.create(CANDIDATE_ID, { sourceText: SOURCE });

    expect(result.seniority).toBe(InterviewDifficulty.SENIOR);
    expect(result.fitSummary).toContain('Moderate fit');
    expect(result.interviewFocusAreas).toEqual(
      expect.arrayContaining([
        'Validate ramp-up plan for Next.js',
        'Validate ramp-up plan for AWS',
      ]),
    );
    expect(prisma.candidateJobPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        candidateId: CANDIDATE_ID,
        sourceText: SOURCE.trim(),
        requiredSkills: expect.arrayContaining(['React', 'TypeScript']),
        technologies: expect.arrayContaining(['React', 'TypeScript']),
        softSkills: expect.arrayContaining(['communication', 'ownership']),
      }),
    });
  });

  it('uses parsed CV evidence when calculating job-post fit', async () => {
    prisma.user.findUnique.mockResolvedValue({
      techStack: [],
      targetRole: 'Frontend Engineer',
      cvText:
        'Delivered React and TypeScript products with Next.js, REST, PostgreSQL, AWS, and Docker.',
    });
    prisma.candidateJobPost.create.mockResolvedValue(
      makePost({ matchScore: 100, skillGaps: [] }),
    );

    await service.create(CANDIDATE_ID, { sourceText: SOURCE });

    expect(prisma.candidateJobPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        matchScore: 100,
        skillGaps: [],
      }),
    });
  });

  it('lists and renames only owned posts', async () => {
    prisma.candidateJobPost.findMany.mockResolvedValue([makePost()]);
    await expect(service.list(CANDIDATE_ID)).resolves.toHaveLength(1);
    expect(prisma.candidateJobPost.findMany).toHaveBeenCalledWith({
      where: { candidateId: CANDIDATE_ID },
      orderBy: { updatedAt: 'desc' },
    });

    prisma.candidateJobPost.findFirst.mockResolvedValue(makePost());
    prisma.candidateJobPost.update.mockResolvedValue(
      makePost({ name: 'Dream role' }),
    );
    await service.rename(POST_ID, CANDIDATE_ID, { name: ' Dream role ' });
    expect(prisma.candidateJobPost.update).toHaveBeenCalledWith({
      where: { id: POST_ID },
      data: { name: 'Dream role' },
    });
  });

  it('starts a JD-specific sequential interview and stores the flow id', async () => {
    prisma.candidateJobPost.findFirst.mockResolvedValue(makePost());
    sequential.createFromCustomJobPost.mockResolvedValue({
      id: FLOW_ID,
      candidateId: CANDIDATE_ID,
      status: 'IN_PROGRESS',
      stages: [],
      nextStage: null,
      difficulty: InterviewDifficulty.SENIOR,
      targetJobDescription: SOURCE,
      customInstructions: null,
      codingLanguage: 'typescript',
      jobId: null,
      clerkOrgId: null,
      createdAt: new Date(),
      completedAt: null,
    });
    prisma.candidateJobPost.update.mockResolvedValue(
      makePost({ lastSequentialInterviewId: FLOW_ID }),
    );

    const result = await service.startInterview(POST_ID, CANDIDATE_ID);

    expect(result.interview.id).toBe(FLOW_ID);
    expect(sequential.createFromCustomJobPost).toHaveBeenCalledWith(
      CANDIDATE_ID,
      POST_ID,
      expect.objectContaining({
        difficulty: InterviewDifficulty.SENIOR,
        targetJobDescription: SOURCE,
        codingLanguage: 'typescript',
      }),
    );
    expect(prisma.candidateJobPost.update).toHaveBeenCalledWith({
      where: { id: POST_ID },
      data: { lastSequentialInterviewId: FLOW_ID },
    });
  });

  it('returns a single owned post scoped to the candidate', async () => {
    prisma.candidateJobPost.findFirst.mockResolvedValue(makePost());
    const result = await service.findOne(POST_ID, CANDIDATE_ID);
    expect(result.id).toBe(POST_ID);
    expect(result.interviewFocusAreas).toEqual(
      expect.arrayContaining([
        'Probe evidence for: Build React and TypeScript user interfaces.',
        'Assess communication with a concrete past example',
      ]),
    );
    expect(prisma.candidateJobPost.findFirst).toHaveBeenCalledWith({
      where: { id: POST_ID, candidateId: CANDIDATE_ID },
    });
  });

  it('returns strong and stretch fit summaries from the computed response', async () => {
    prisma.candidateJobPost.findFirst
      .mockResolvedValueOnce(makePost({ matchScore: 90, skillGaps: [] }))
      .mockResolvedValueOnce(makePost({ matchScore: 35 }));

    await expect(service.findOne(POST_ID, CANDIDATE_ID)).resolves.toMatchObject(
      {
        fitSummary: expect.stringContaining('Strong fit'),
      },
    );
    await expect(service.findOne(POST_ID, CANDIDATE_ID)).resolves.toMatchObject(
      {
        fitSummary: expect.stringContaining('Stretch fit'),
      },
    );
  });

  it('404s every owner-scoped read/write for a post owned by another candidate', async () => {
    prisma.candidateJobPost.findFirst.mockResolvedValue(null);
    await expect(service.findOne(POST_ID, CANDIDATE_ID)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.rename(POST_ID, CANDIDATE_ID, { name: 'New name' }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.startInterview(POST_ID, CANDIDATE_ID)).rejects.toThrow(
      NotFoundException,
    );
    // A 404 must short-circuit before any mutation or interview kickoff.
    expect(prisma.candidateJobPost.update).not.toHaveBeenCalled();
    expect(sequential.createFromCustomJobPost).not.toHaveBeenCalled();
  });

  it('detects staff seniority, floors the score when nothing matches, and infers the coding language', async () => {
    prisma.user.findUnique.mockResolvedValue({
      techStack: [],
      targetRole: null,
      cvText: null,
    });
    prisma.candidateJobPost.create.mockResolvedValue(
      makePost({ seniority: InterviewDifficulty.STAFF }),
    );

    await service.create(CANDIDATE_ID, {
      sourceText:
        'Staff Backend Engineer at Globex\nRequirements\n- Python, Django, PostgreSQL\n- Leadership and mentoring across squads',
    });

    expect(prisma.candidateJobPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        seniority: InterviewDifficulty.STAFF,
        companyName: 'Globex',
        technologies: expect.arrayContaining([
          'Python',
          'Django',
          'PostgreSQL',
        ]),
        softSkills: expect.arrayContaining(['leadership', 'mentoring']),
        // Empty candidate stack ⇒ every required skill is a gap, score floored at 20.
        matchScore: 20,
        skillGaps: expect.arrayContaining(['Python', 'Django', 'PostgreSQL']),
      }),
    });
  });

  it('returns a neutral score and a default name when no skills or title are detected', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.candidateJobPost.create.mockResolvedValue(
      makePost({ seniority: InterviewDifficulty.INTERN }),
    );

    await service.create(CANDIDATE_ID, {
      sourceText:
        'Intern position. We are looking for a motivated person to join our friendly team and learn a lot together.',
    });

    expect(prisma.candidateJobPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Custom job interview',
        jobTitle: null,
        seniority: InterviewDifficulty.INTERN,
        matchScore: 55,
        skillGaps: [],
      }),
    });
  });

  it('falls back to junior seniority when no seniority signal is present', async () => {
    prisma.user.findUnique.mockResolvedValue({
      techStack: ['React'],
      targetRole: null,
      cvText: null,
    });
    prisma.candidateJobPost.create.mockResolvedValue(makePost());

    await service.create(CANDIDATE_ID, {
      sourceText:
        'Frontend Developer\nRequirements\n- React and JavaScript for our web app\n- Teamwork and curiosity',
    });

    expect(prisma.candidateJobPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        seniority: InterviewDifficulty.JUNIOR,
      }),
    });
  });

  it('starts an interview with no coding language when the stack has none', async () => {
    prisma.candidateJobPost.findFirst.mockResolvedValue(
      makePost({ technologies: ['React', 'REST'] }),
    );
    sequential.createFromCustomJobPost.mockResolvedValue({
      id: FLOW_ID,
      candidateId: CANDIDATE_ID,
      status: 'IN_PROGRESS',
      stages: [],
      nextStage: null,
      difficulty: InterviewDifficulty.SENIOR,
      targetJobDescription: SOURCE,
      codingLanguage: null,
      jobId: null,
      clerkOrgId: null,
      createdAt: new Date(),
      completedAt: null,
    });
    prisma.candidateJobPost.update.mockResolvedValue(
      makePost({ lastSequentialInterviewId: FLOW_ID }),
    );

    await service.startInterview(POST_ID, CANDIDATE_ID);

    expect(sequential.createFromCustomJobPost).toHaveBeenCalledWith(
      CANDIDATE_ID,
      POST_ID,
      expect.objectContaining({ codingLanguage: undefined }),
    );
  });
});
