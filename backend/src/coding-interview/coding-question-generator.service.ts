import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import { InterviewDifficulty, Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ExecutorService } from './executor.service';
import { buildPythonHarness } from './harnesses/python.harness';
import { buildJavaScriptHarness } from './harnesses/javascript.harness';
import { parseHarnessOutput, type HarnessTestInput } from './harnesses/common';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

const GENERATED_PROBLEM_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING },
    description: { type: SchemaType.STRING },
    examples: { type: SchemaType.ARRAY, items: { type: SchemaType.OBJECT } },
    constraints: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    topics: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    difficulty: { type: SchemaType.STRING },
    starterCode: { type: SchemaType.OBJECT },
    typeSignatures: { type: SchemaType.OBJECT },
    referenceSolution: { type: SchemaType.OBJECT },
    testInputs: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.ARRAY, items: { type: SchemaType.OBJECT } },
    },
  },
  required: [
    'title',
    'description',
    'examples',
    'constraints',
    'topics',
    'difficulty',
    'starterCode',
    'typeSignatures',
    'referenceSolution',
    'testInputs',
  ],
} as unknown as Schema;

interface GeneratedProblemPayload {
  title: string;
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string[];
  topics: string[];
  difficulty: InterviewDifficulty;
  starterCode: Record<string, string>;
  typeSignatures: Record<string, unknown>;
  referenceSolution: { language: 'python' | 'javascript'; code: string };
  testInputs: unknown[][];
}

@Injectable()
export class CodingQuestionGeneratorService {
  private readonly logger = new Logger(CodingQuestionGeneratorService.name);
  private readonly model: GenerativeModel | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly executor: ExecutorService,
  ) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.model = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — generated coding pool disabled.',
      );
      return;
    }
    this.model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
      model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: GENERATED_PROBLEM_SCHEMA,
        temperature: 0.35,
      },
    });
  }

  async generateForJob(jobId: string): Promise<string | null> {
    if (!this.model) return null;
    const job = await this.prisma.jobPosting.findUnique({
      where: { id: jobId },
    });
    if (!job || !job.stages.includes('LIVE_CODING')) return null;

    const raw = await this.generateRaw(
      job.title,
      job.description,
      job.seniority,
    );
    const validation = await this.validateGeneratedProblem(raw);
    const slug = this.uniqueSlug(raw.title, job.id);

    const created = await this.prisma.codingProblem.create({
      data: {
        slug,
        title: raw.title,
        difficulty: job.seniority,
        topics: raw.topics,
        description: raw.description,
        examples: raw.examples as unknown as Prisma.InputJsonValue,
        constraints: raw.constraints,
        starterCode: raw.starterCode as Prisma.InputJsonValue,
        typeSignatures: raw.typeSignatures as Prisma.InputJsonValue,
        referenceSolution:
          raw.referenceSolution as unknown as Prisma.InputJsonValue,
        source: 'GENERATED',
        generatedForJobId: job.id,
        reviewStatus: 'AUTO_VALIDATED',
        validationMeta: validation.meta as Prisma.InputJsonValue,
        testCases: {
          create: validation.expected.map((row, index) => ({
            input: raw.testInputs[index] as Prisma.InputJsonValue,
            expected: row as Prisma.InputJsonValue,
            isHidden: index >= Math.min(3, validation.expected.length),
            ordinal: index + 1,
          })),
        },
      },
    });
    this.logger.log(
      `Generated coding problem ${created.slug} for job ${job.id}`,
    );
    return created.id;
  }

  private async generateRaw(
    title: string,
    description: string,
    seniority: InterviewDifficulty,
  ): Promise<GeneratedProblemPayload> {
    if (!this.model) {
      throw new InternalServerErrorException('Generator is not configured');
    }
    const prompt = `Create one deterministic live-coding interview problem tailored to this job.

Seniority: ${seniority}

${UNTRUSTED_INPUT_DIRECTIVE}

Recruiter-authored job context:
${fenceUntrusted(
  'RECRUITER JOB CONTEXT',
  JSON.stringify({ title, description }),
  12_000,
)}

Requirements:
- Return JSON only in the requested schema.
- Use function name solution.
- Include starterCode for javascript, typescript, python, java, go, csharp, cpp.
- Include typeSignatures for all seven languages using only descriptors: int, long, double, boolean, string, int[], string[], double[], boolean[], int[][], string[][].
- referenceSolution must be Python or JavaScript.
- testInputs is an array of argument arrays only; do not include expected outputs.
- Avoid maps/custom structs and nondeterministic tasks.`;
    const response = await this.model.generateContent(prompt);
    const text = response.response.text();
    let parsed: GeneratedProblemPayload;
    try {
      parsed = JSON.parse(text) as GeneratedProblemPayload;
    } catch {
      throw new InternalServerErrorException(
        'Generator returned malformed JSON',
      );
    }
    // Normalize the reference-solution language so a capitalized/aliased value
    // ("Python", "JS") still routes to a real harness + Piston runtime. Reject
    // anything we can't validate with a dynamic-language harness.
    const lang = parsed.referenceSolution?.language?.toLowerCase().trim();
    const normalized =
      lang === 'python' || lang === 'py'
        ? 'python'
        : lang === 'javascript' || lang === 'js' || lang === 'node'
          ? 'javascript'
          : null;
    if (!normalized || typeof parsed.referenceSolution?.code !== 'string') {
      throw new InternalServerErrorException(
        'Generator reference solution must be Python or JavaScript',
      );
    }
    parsed.referenceSolution.language = normalized;
    return parsed;
  }

  private async validateGeneratedProblem(problem: GeneratedProblemPayload) {
    const tests: HarnessTestInput[] = problem.testInputs.map((args, index) => ({
      id: `generated-${index + 1}`,
      args,
    }));
    const source =
      problem.referenceSolution.language === 'python'
        ? buildPythonHarness(problem.referenceSolution.code, tests)
        : buildJavaScriptHarness(problem.referenceSolution.code, tests);
    const first = await this.executor.runCode(
      problem.referenceSolution.language,
      source,
    );
    const second = await this.executor.runCode(
      problem.referenceSolution.language,
      source,
    );
    if (first.status !== 'success' || second.status !== 'success') {
      throw new InternalServerErrorException('Generated reference failed');
    }
    const firstRows = parseHarnessOutput(first.stdout);
    const secondRows = parseHarnessOutput(second.stdout);
    if (
      firstRows.length !== tests.length ||
      firstRows.some((row) => row.error !== null)
    ) {
      throw new InternalServerErrorException(
        'Generated tests failed validation',
      );
    }
    const firstHash = createHash('sha256').update(first.stdout).digest('hex');
    const secondHash = createHash('sha256').update(second.stdout).digest('hex');
    if (firstHash !== secondHash || secondRows.length !== firstRows.length) {
      throw new InternalServerErrorException(
        'Generated problem is nondeterministic',
      );
    }
    return {
      expected: firstRows.map(
        (row) => JSON.parse(row.output ?? 'null') as unknown,
      ),
      meta: {
        validatedAt: new Date().toISOString(),
        tests: tests.length,
        hash: firstHash,
      },
    };
  }

  private uniqueSlug(title: string, jobId: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 56);
    const hash = createHash('sha1')
      .update(`${title}:${jobId}:${Date.now()}`)
      .digest('hex')
      .slice(0, 8);
    return `${base || 'generated-problem'}-${hash}`;
  }
}
