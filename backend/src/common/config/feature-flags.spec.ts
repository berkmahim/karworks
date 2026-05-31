import { isVisualAffectEnabled } from './feature-flags';

describe('feature flags', () => {
  it('keeps visual affect disabled by default', () => {
    expect(isVisualAffectEnabled({})).toBe(false);
  });

  it('enables visual affect only for an explicit true value', () => {
    expect(isVisualAffectEnabled({ VISUAL_AFFECT_ENABLED: 'true' })).toBe(true);
    expect(isVisualAffectEnabled({ VISUAL_AFFECT_ENABLED: ' TRUE ' })).toBe(
      true,
    );
    expect(isVisualAffectEnabled({ VISUAL_AFFECT_ENABLED: '1' })).toBe(false);
    expect(isVisualAffectEnabled({ VISUAL_AFFECT_ENABLED: 'false' })).toBe(
      false,
    );
  });
});
