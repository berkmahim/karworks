import { ExecutorService } from './executor.service';
import { InternalServerErrorException } from '@nestjs/common';

/**
 * Failure-mode tests for the Piston executor (S1.5).
 *
 * The happy-path is exercised end-to-end via the smoke-test docs;
 * what we hadn't covered until now is the "integration partner is
 * angry" branches, which absolutely happen in production:
 *   - Piston returns 503 (overload) → service must surface a clear
 *     InternalServerErrorException, not a raw fetch error.
 *   - Piston returns a "runtime is unknown" 400 → same.
 *   - Network blip (fetch throws) → same.
 *
 * We stub global.fetch directly. Faster + simpler than mocking Nest
 * HTTP service modules, since the executor only ever calls fetch().
 */
describe('ExecutorService — failure modes', () => {
  let executor: ExecutorService;
  const ORIGINAL_FETCH = global.fetch;
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      PISTON_BASE_URL: 'http://localhost:2000',
    };
    executor = new ExecutorService();
  });

  afterEach(() => {
    global.fetch = ORIGINAL_FETCH;
    process.env = ORIGINAL_ENV;
    jest.clearAllMocks();
  });

  it('throws InternalServerErrorException when Piston returns 503', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(new Response('Service overloaded', { status: 503 }));

    await expect(
      executor.runCode('javascript', 'console.log("hi")'),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('throws InternalServerErrorException on a network-level fetch failure', async () => {
    // Simulates "Piston container crashed" / "DNS resolution failed".
    // The candidate-facing message must NOT leak the raw Error.
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(
      executor.runCode('javascript', 'console.log("hi")'),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('throws InternalServerErrorException when Piston returns 400 (unknown runtime)', async () => {
    // The "node-20.11.1 runtime is unknown" mistake we hit during
    // the Judge0→Piston migration. Production code must surface a
    // controlled exception so the candidate sees a useful message.
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ message: 'node-20.11.1 runtime is unknown' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    await expect(
      executor.runCode('javascript', 'console.log("hi")'),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('fails before execute when /runtimes confirms a configured runtime is missing', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify([
            { language: 'python', version: '3.12.0', aliases: ['py'] },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    await expect(
      executor.runCode('javascript', 'console.log("hi")'),
    ).rejects.toThrow(InternalServerErrorException);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:2000/api/v2/runtimes',
    );
  });
});
