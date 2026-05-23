import { EvaluationQueueService } from './evaluation-queue.service';

/** Flush pending microtasks/timers so the async drain loop settles. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('EvaluationQueueService', () => {
  let queue: EvaluationQueueService;

  beforeEach(() => {
    queue = new EvaluationQueueService();
  });

  it('processes enqueued jobs through the registered processor', async () => {
    const processed: string[] = [];
    queue.registerProcessor((id) => {
      processed.push(id);
      return Promise.resolve();
    });

    queue.enqueue('a');
    queue.enqueue('b');
    await flush();

    expect(processed).toEqual(['a', 'b']);
  });

  it('de-dupes an id still waiting behind a running job', async () => {
    const processed: string[] = [];
    // Hold the first job ('a') so 'b' is enqueued twice while it sits pending.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    queue.registerProcessor(async (id) => {
      if (id === 'a') await gate;
      processed.push(id);
    });

    queue.enqueue('a'); // drain picks 'a' up, then awaits the gate
    queue.enqueue('b'); // 'b' is now pending behind 'a'
    queue.enqueue('b'); // ignored — 'b' already pending
    release();
    await flush();
    await flush();

    expect(processed).toEqual(['a', 'b']);
  });

  it('keeps draining after a job throws (one bad job cannot wedge the queue)', async () => {
    const processed: string[] = [];
    queue.registerProcessor((id) => {
      if (id === 'boom') return Promise.reject(new Error('processor blew up'));
      processed.push(id);
      return Promise.resolve();
    });

    queue.enqueue('boom');
    queue.enqueue('ok');
    await flush();
    await flush();

    expect(processed).toEqual(['ok']);
  });

  it('holds the job (no throw) when no processor is registered yet', async () => {
    expect(() => queue.enqueue('x')).not.toThrow();
    await flush();
    // With no processor the drain bails without consuming — the job stays
    // pending so a later registration + enqueue can still pick it up.
    expect(queue.size).toBe(1);
  });
});
