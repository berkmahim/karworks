import { mock } from 'jest-mock-extended';
import { ProblemGenerationQueueService } from './problem-generation-queue.service';
import { CodingQuestionGeneratorService } from './coding-question-generator.service';

/** Flush pending microtasks so the async drain loop settles. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('ProblemGenerationQueueService', () => {
  let generator: ReturnType<typeof mock<CodingQuestionGeneratorService>>;
  let queue: ProblemGenerationQueueService;

  beforeEach(() => {
    generator = mock<CodingQuestionGeneratorService>();
    generator.generateForJob.mockResolvedValue(null);
    queue = new ProblemGenerationQueueService(generator);
  });

  it('drains enqueued jobs through the generator', async () => {
    queue.enqueue('job_a');
    queue.enqueue('job_b');
    await flush();
    await flush();

    expect(generator.generateForJob).toHaveBeenCalledWith('job_a');
    expect(generator.generateForJob).toHaveBeenCalledWith('job_b');
    expect(generator.generateForJob).toHaveBeenCalledTimes(2);
  });

  it('de-dupes a job already queued', async () => {
    // Hold the first job so the duplicate lands while it is still pending.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    generator.generateForJob.mockImplementation(async (id) => {
      if (id === 'job_a') await gate;
      return null;
    });

    queue.enqueue('job_a');
    queue.enqueue('job_b');
    queue.enqueue('job_b'); // ignored — already pending
    release();
    await flush();
    await flush();

    const calls = generator.generateForJob.mock.calls.map((c) => c[0]);
    expect(calls.filter((id) => id === 'job_b')).toHaveLength(1);
  });

  it('keeps draining after a job throws', async () => {
    generator.generateForJob.mockImplementation((id) =>
      id === 'boom'
        ? Promise.reject(new Error('generation failed'))
        : Promise.resolve(null),
    );

    queue.enqueue('boom');
    queue.enqueue('ok');
    await flush();
    await flush();

    expect(generator.generateForJob).toHaveBeenCalledWith('ok');
  });
});
