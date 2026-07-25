import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CandidateJobPost, InterviewDifficulty } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SequentialInterviewService } from '../sequential-interview/sequential-interview.service';
import {
  CandidateJobPostResponseDto,
  CreateCandidateJobPostDto,
  StartCandidateJobPostInterviewResponseDto,
  UpdateCandidateJobPostDto,
} from './dto/candidate-job-post.dto';

const SKILL_CATALOG = [
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'NestJS',
  'Express',
  'Python',
  'Django',
  'FastAPI',
  'Java',
  'Spring',
  'Go',
  'C#',
  '.NET',
  'C++',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'AWS',
  'GCP',
  'Azure',
  'Docker',
  'Kubernetes',
  'GraphQL',
  'REST',
  'CI/CD',
  'Terraform',
  'Kafka',
  'RabbitMQ',
] as const;

const SOFT_SKILLS = [
  'communication',
  'collaboration',
  'ownership',
  'leadership',
  'mentoring',
  'problem solving',
  'stakeholder management',
  'agile',
] as const;

interface ParsedJobPost {
  jobTitle: string | null;
  companyName: string | null;
  seniority: InterviewDifficulty;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  responsibilities: string[];
  technologies: string[];
  languageRequirements: string[];
  softSkills: string[];
}

/**
 * Candidate-owned external job-post analyzer. The parser is deterministic by
 * design for v1: it extracts enough structured context to drive a tailored
 * interview and prep roadmap without adding another LLM dependency to save.
 */
@Injectable()
export class CandidateJobPostsService {
  private readonly logger = new Logger(CandidateJobPostsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sequential: SequentialInterviewService,
  ) {}

  async create(
    candidateId: string,
    dto: CreateCandidateJobPostDto,
  ): Promise<CandidateJobPostResponseDto> {
    const sourceText = dto.sourceText.trim();
    const parsed = this.parse(sourceText);
    const profile = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: { techStack: true, targetRole: true, cvText: true },
    });
    const match = this.matchProfile(
      parsed,
      profile?.techStack ?? [],
      profile?.cvText ?? null,
    );
    const name =
      dto.name?.trim() ||
      [parsed.jobTitle, parsed.companyName].filter(Boolean).join(' · ') ||
      'Custom job interview';

    const row = await this.prisma.candidateJobPost.create({
      data: {
        candidateId,
        name,
        sourceText,
        ...parsed,
        matchScore: match.score,
        skillGaps: match.gaps,
        preparationRoadmap: this.roadmap(parsed, match.gaps),
      },
    });
    this.logger.log(`Candidate job post ${row.id} created for ${candidateId}`);
    return this.toResponse(row);
  }

  async list(candidateId: string): Promise<CandidateJobPostResponseDto[]> {
    const rows = await this.prisma.candidateJobPost.findMany({
      where: { candidateId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(
    id: string,
    candidateId: string,
  ): Promise<CandidateJobPostResponseDto> {
    return this.toResponse(await this.getOwnedOrThrow(id, candidateId));
  }

  async rename(
    id: string,
    candidateId: string,
    dto: UpdateCandidateJobPostDto,
  ): Promise<CandidateJobPostResponseDto> {
    await this.getOwnedOrThrow(id, candidateId);
    const row = await this.prisma.candidateJobPost.update({
      where: { id },
      data: { name: dto.name.trim() },
    });
    return this.toResponse(row);
  }

  async startInterview(
    id: string,
    candidateId: string,
  ): Promise<StartCandidateJobPostInterviewResponseDto> {
    const row = await this.getOwnedOrThrow(id, candidateId);
    const interview = await this.sequential.createFromCustomJobPost(
      candidateId,
      row.id,
      {
        difficulty: row.seniority,
        targetJobDescription: row.sourceText.slice(0, 8000),
        codingLanguage: this.preferredCodingLanguage(row.technologies),
      },
    );
    const updated = await this.prisma.candidateJobPost.update({
      where: { id },
      data: { lastSequentialInterviewId: interview.id },
    });
    return {
      jobPost: this.toResponse(updated),
      interview,
    };
  }

  private parse(text: string): ParsedJobPost {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const lower = text.toLowerCase();
    const jobTitle = this.extractTitle(lines);
    return {
      jobTitle,
      companyName: this.extractCompany(lines),
      seniority: this.extractSeniority(lower),
      requiredSkills: this.extractSkills(text, [
        'required',
        'requirements',
        'qualifications',
        'must have',
      ]),
      niceToHaveSkills: this.extractSkills(text, [
        'nice to have',
        'preferred',
        'plus',
        'bonus',
      ]),
      responsibilities: this.extractBullets(text, [
        'responsibilities',
        'what you will do',
        'about the role',
      ]).slice(0, 8),
      technologies: this.extractTechnologies(text),
      languageRequirements: this.extractLanguages(text),
      softSkills: SOFT_SKILLS.filter((skill) => lower.includes(skill)),
    };
  }

  private extractTitle(lines: string[]): string | null {
    const titled = lines.find((line) =>
      /engineer|developer|designer|manager|analyst|scientist|architect/i.test(
        line,
      ),
    );
    return titled ? titled.replace(/^job title:\s*/i, '').slice(0, 120) : null;
  }

  private extractCompany(lines: string[]): string | null {
    const explicit = lines.find((line) => /^company[:\s]/i.test(line));
    if (explicit) return explicit.replace(/^company[:\s]*/i, '').slice(0, 120);
    const atLine = lines.find((line) => /\sat\s[A-Z][\w .-]+/.test(line));
    const match = atLine?.match(/\sat\s([^,|]+)/);
    return match?.[1]?.trim().slice(0, 120) ?? null;
  }

  private extractSeniority(text: string): InterviewDifficulty {
    if (/staff|principal|lead/.test(text)) return InterviewDifficulty.STAFF;
    if (/senior|sr\./.test(text)) return InterviewDifficulty.SENIOR;
    if (/mid|intermediate/.test(text)) return InterviewDifficulty.MID;
    if (/intern|internship/.test(text)) return InterviewDifficulty.INTERN;
    return InterviewDifficulty.JUNIOR;
  }

  private extractSkills(text: string, anchors: string[]): string[] {
    const lower = text.toLowerCase();
    const matched = SKILL_CATALOG.filter((skill) =>
      lower.includes(skill.toLowerCase()),
    );
    const anchored = anchors.some((anchor) => lower.includes(anchor));
    return anchored ? matched.slice(0, 12) : matched.slice(0, 8);
  }

  private extractTechnologies(text: string): string[] {
    const lower = text.toLowerCase();
    return SKILL_CATALOG.filter((skill) =>
      lower.includes(skill.toLowerCase()),
    ).slice(0, 16);
  }

  private extractLanguages(text: string): string[] {
    const languages = ['English', 'Turkish', 'German', 'French', 'Spanish'];
    const lower = text.toLowerCase();
    return languages.filter((language) =>
      lower.includes(language.toLowerCase()),
    );
  }

  private extractBullets(text: string, anchors: string[]): string[] {
    const lower = text.toLowerCase();
    const hasAnchor = anchors.some((anchor) => lower.includes(anchor));
    const bullets = text
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^[-*•]\s*/, ''))
      .filter((line) => line.length >= 18 && line.length <= 220);
    return (hasAnchor ? bullets : bullets.slice(0, 4)).slice(0, 8);
  }

  private matchProfile(
    parsed: ParsedJobPost,
    techStack: string[],
    cvText: string | null,
  ): { score: number; gaps: string[] } {
    const normalizeSkill = (value: string) =>
      value.toLowerCase().replace(/[^a-z0-9+#.]+/g, '');
    const candidateStack = new Set(techStack.map(normalizeSkill));
    const candidateCv = cvText ?? '';
    const required = Array.from(
      new Set([...parsed.requiredSkills, ...parsed.technologies]),
    );
    if (required.length === 0) return { score: 55, gaps: [] };
    const matched = required.filter((skill) => {
      if (candidateStack.has(normalizeSkill(skill))) return true;
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(
        candidateCv,
      );
    });
    const score = Math.max(
      20,
      Math.round((matched.length / required.length) * 100),
    );
    return {
      score,
      gaps: required.filter((skill) => !matched.includes(skill)).slice(0, 8),
    };
  }

  private roadmap(parsed: ParsedJobPost, gaps: string[]): string[] {
    const core = gaps
      .slice(0, 4)
      .map(
        (gap) =>
          `Review ${gap} fundamentals and prepare one project example that proves hands-on use.`,
      );
    const responsibilities = parsed.responsibilities
      .slice(0, 3)
      .map((item) => `Prepare a STAR-style story for: ${item}`);
    return [
      ...core,
      ...responsibilities,
      'Prepare a 60-second pitch linking your CV to the most important job requirements.',
      'Run the tailored interview and use the final report to refine weak areas.',
    ].slice(0, 8);
  }

  private preferredCodingLanguage(technologies: string[]): string | undefined {
    const lower = technologies.map((tech) => tech.toLowerCase());
    if (lower.includes('python')) return 'python';
    if (lower.includes('java')) return 'java';
    if (lower.includes('go')) return 'go';
    if (lower.includes('c#') || lower.includes('.net')) return 'csharp';
    if (lower.includes('c++')) return 'cpp';
    if (lower.includes('typescript')) return 'typescript';
    return undefined;
  }

  private async getOwnedOrThrow(
    id: string,
    candidateId: string,
  ): Promise<CandidateJobPost> {
    const row = await this.prisma.candidateJobPost.findFirst({
      where: { id, candidateId },
    });
    if (!row) throw new NotFoundException('Custom job post not found');
    return row;
  }

  private toResponse(row: CandidateJobPost): CandidateJobPostResponseDto {
    return {
      id: row.id,
      candidateId: row.candidateId,
      name: row.name,
      sourceText: row.sourceText,
      jobTitle: row.jobTitle,
      companyName: row.companyName,
      seniority: row.seniority,
      requiredSkills: row.requiredSkills,
      niceToHaveSkills: row.niceToHaveSkills,
      responsibilities: row.responsibilities,
      technologies: row.technologies,
      languageRequirements: row.languageRequirements,
      softSkills: row.softSkills,
      matchScore: row.matchScore,
      fitSummary: this.fitSummary(row),
      interviewFocusAreas: this.interviewFocusAreas(row),
      skillGaps: row.skillGaps,
      preparationRoadmap: row.preparationRoadmap,
      lastSequentialInterviewId: row.lastSequentialInterviewId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private fitSummary(row: CandidateJobPost): string {
    const title = row.jobTitle ?? 'this role';
    if (row.matchScore >= 80) {
      return `Strong fit for ${title}: your saved profile already covers most required signals. Use the interview to prove depth, tradeoffs, and recent hands-on examples.`;
    }
    if (row.matchScore >= 60) {
      const gap = row.skillGaps[0];
      return gap
        ? `Moderate fit for ${title}: the core profile is close, but ${gap} should be prepared before the interview.`
        : `Moderate fit for ${title}: the role has enough overlap to practice, but add sharper proof stories for the most important responsibilities.`;
    }
    return `Stretch fit for ${title}: the posting mentions several requirements outside your saved profile. Treat this as a preparation sprint before relying on the final score.`;
  }

  private interviewFocusAreas(row: CandidateJobPost): string[] {
    const gaps = row.skillGaps
      .slice(0, 3)
      .map((gap) => `Validate ramp-up plan for ${gap}`);
    const responsibilities = row.responsibilities
      .slice(0, 2)
      .map((item) => `Probe evidence for: ${item}`);
    const softSkills = row.softSkills
      .slice(0, 2)
      .map((skill) => `Assess ${skill} with a concrete past example`);
    const techDepth = row.technologies
      .slice(0, 2)
      .map((tech) => `Check hands-on depth in ${tech}`);
    const combined = [
      ...gaps,
      ...responsibilities,
      ...softSkills,
      ...techDepth,
    ];
    return combined.length > 0
      ? combined.slice(0, 6)
      : [
          'Establish role baseline and ask follow-ups from the pasted job description',
        ];
  }
}
