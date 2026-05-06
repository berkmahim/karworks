import { computeDeliveryMetrics } from './delivery-metrics';
import type { ConversationTranscriptMessage } from '../elevenlabs/elevenlabs.service';

function makeTranscript(
  turns: Array<{ role: 'agent' | 'user'; message: string; t: number }>,
): ConversationTranscriptMessage[] {
  return turns.map((t) => ({
    role: t.role,
    message: t.message,
    time_in_call_secs: t.t,
  }));
}

describe('computeDeliveryMetrics', () => {
  it('returns the empty-state shape when given an empty transcript', () => {
    const result = computeDeliveryMetrics([]);
    expect(result.wordCount).toBe(0);
    expect(result.fillerCount).toBe(0);
    expect(result.score).toBe(30); // floor for no-speech
    expect(result.notes).toEqual(
      expect.arrayContaining(['Very limited candidate speech captured']),
    );
  });

  it('only counts user turns, never agent turns', () => {
    const t = makeTranscript([
      { role: 'agent', message: 'um um um um um um um um', t: 0 },
      { role: 'user', message: 'I designed a queue-backed system.', t: 5 },
      { role: 'user', message: 'It scaled to 10k req/sec.', t: 30 },
    ]);
    const r = computeDeliveryMetrics(t);
    expect(r.fillerCount).toBe(0); // all the "um"s were the agent
  });

  it('detects English filler words case-insensitively', () => {
    const t = makeTranscript([
      {
        role: 'user',
        message:
          'Um, like, basically I, you know, designed it, sort of like a queue.',
        t: 0,
      },
      { role: 'user', message: 'And it worked.', t: 30 },
    ]);
    const r = computeDeliveryMetrics(t);
    // um, like, basically, you know, sort of, like → 6 fillers
    expect(r.fillerCount).toBeGreaterThanOrEqual(5);
  });

  it('scores a clean, well-paced speaker high', () => {
    // 30 seconds of candidate speech (gap-based estimate gives 50% of 60s=30s)
    // with ~75 words = 150 wpm, no fillers.
    const message = Array.from({ length: 75 }).fill('engineering').join(' ');
    const t = makeTranscript([
      { role: 'user', message, t: 0 },
      { role: 'user', message: 'and that is how I shipped it.', t: 60 },
    ]);
    const r = computeDeliveryMetrics(t);
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.notes).toEqual(
      expect.arrayContaining([expect.stringMatching(/clear|polished/i)]),
    );
  });

  it('penalizes a heavily filler-laden speaker', () => {
    const fillerHeavy = Array.from({ length: 40 })
      .fill('um like you know')
      .join(' ');
    const t = makeTranscript([
      { role: 'user', message: fillerHeavy, t: 0 },
      { role: 'user', message: 'and that is my answer.', t: 60 },
    ]);
    const r = computeDeliveryMetrics(t);
    expect(r.fillerCount).toBeGreaterThan(40);
    expect(r.score).toBeLessThan(60);
  });

  it('flags a too-slow speaker in the notes', () => {
    // 50 words over 60 seconds (gap-based gives 30s candidate time, 50/0.5min = 100 wpm)
    // Actually: 50 words / 0.5 min = 100 wpm, which is the lower threshold. Let's go below.
    // 30 words over 60s of gap → 30/0.5min = 60 wpm.
    const slowMessage = Array.from({ length: 30 }).fill('word').join(' ');
    const t = makeTranscript([
      { role: 'user', message: slowMessage, t: 0 },
      { role: 'user', message: 'done', t: 60 },
    ]);
    const r = computeDeliveryMetrics(t);
    expect(r.wordsPerMinute).toBeLessThan(100);
    expect(r.notes.some((n) => /slow|halting/i.test(n))).toBe(true);
  });

  it('flags a too-fast speaker in the notes', () => {
    // 200 words over 60s of gap → 200/0.5min = 400 wpm. (Way above 200.)
    const fastMessage = Array.from({ length: 200 }).fill('word').join(' ');
    const t = makeTranscript([
      { role: 'user', message: fastMessage, t: 0 },
      { role: 'user', message: 'done', t: 60 },
    ]);
    const r = computeDeliveryMetrics(t);
    expect(r.wordsPerMinute).toBeGreaterThan(200);
    expect(r.notes.some((n) => /fast|rushed/i.test(n))).toBe(true);
  });

  it('does not crash when timestamps are missing on the final turn', () => {
    const t: ConversationTranscriptMessage[] = [
      { role: 'user', message: 'first turn', time_in_call_secs: 0 },
      { role: 'user', message: 'last turn no timestamp' },
    ];
    expect(() => computeDeliveryMetrics(t)).not.toThrow();
  });
});
