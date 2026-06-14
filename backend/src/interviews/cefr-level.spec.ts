import { cefrLevelFromScore } from './cefr-level';

describe('cefrLevelFromScore', () => {
  it.each([
    [-10, 'A1'],
    [0, 'A1'],
    [31, 'A1'],
    [32, 'A2'],
    [47, 'A2'],
    [48, 'B1'],
    [63, 'B1'],
    [64, 'B2'],
    [77, 'B2'],
    [78, 'C1'],
    [89, 'C1'],
    [90, 'C2'],
    [120, 'C2'],
  ] as const)('maps score %i to %s', (score, expected) => {
    expect(cefrLevelFromScore(score)).toBe(expected);
  });
});
