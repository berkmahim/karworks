import { computeIntegritySignals } from './integrity-score';

describe('computeIntegritySignals', () => {
  it('returns low risk for clean sessions', () => {
    expect(
      computeIntegritySignals([], { finalCodeLength: 1200 }),
    ).toMatchObject({
      riskLevel: 'low',
      pasteCount: 0,
      pastedChars: 0,
      blurCount: 0,
      tabSwitches: 0,
    });
  });

  it('flags large paste ratios as high risk', () => {
    const result = computeIntegritySignals([{ type: 'paste', chars: 900 }], {
      finalCodeLength: 1000,
    });

    expect(result.riskLevel).toBe('high');
    expect(result.pastedRatio).toBe(0.9);
    expect(result.flags).toContain(
      'Most of the final code appears to have been pasted.',
    );
  });

  it('flags repeated tab switches and long focus loss', () => {
    const result = computeIntegritySignals(
      [
        { type: 'blur', durationMs: 180_000 },
        { type: 'tabswitch' },
        { type: 'tabswitch' },
        { type: 'tabswitch' },
      ],
      { finalCodeLength: 2000 },
    );

    expect(result.riskLevel).toBe('medium');
    expect(result.blurMs).toBe(180_000);
    expect(result.tabSwitches).toBe(3);
  });

  it('ignores malformed event values', () => {
    const result = computeIntegritySignals(
      [
        null,
        'paste',
        { type: 'paste', chars: -10 },
        { type: 'blur', durationMs: Number.NaN },
      ],
      { finalCodeLength: 0 },
    );

    expect(result.riskLevel).toBe('low');
    expect(result.pastedChars).toBe(0);
    expect(result.blurMs).toBe(0);
  });
});
