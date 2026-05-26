import type { FunctionTypeSignature, HarnessTestInput } from './common';
import { buildJavaHarness } from './java.harness';
import { buildGoHarness } from './go.harness';
import { buildCSharpHarness } from './csharp.harness';
import { buildCppHarness } from './cpp.harness';

/**
 * Typed-language harnesses wrap a candidate `solution(...)` for Java/Go/C#/C++.
 * They produce DETERMINISTIC source strings (no I/O), so we assert the wrapper
 * embeds the candidate code, threads each test through, and keeps the shared
 * JSON-line output protocol (`"id"` / `"output"` / `"error"`). These are unit
 * checks on the generated source — actual execution is a Piston smoke test.
 */
const SIGNATURE: FunctionTypeSignature = {
  params: ['int[]', 'int'],
  returns: 'int',
};
const TESTS: HarnessTestInput[] = [
  { id: 'case-1', args: [[1, 2, 3], 2] },
  { id: 'case-2', args: [[4, 5], 9] },
];
const CANDIDATE_MARKER = '/*candidate-solution-marker*/';

const builders: Array<{
  name: string;
  build: (
    code: string,
    tests: HarnessTestInput[],
    sig: FunctionTypeSignature,
  ) => string;
}> = [
  { name: 'java', build: buildJavaHarness },
  { name: 'go', build: buildGoHarness },
  { name: 'csharp', build: buildCSharpHarness },
  { name: 'cpp', build: buildCppHarness },
];

describe.each(builders)('$name harness', ({ build }) => {
  const source = build(CANDIDATE_MARKER, TESTS, SIGNATURE);

  it('embeds the candidate source verbatim', () => {
    expect(source).toContain(CANDIDATE_MARKER);
  });

  it('invokes solution and threads every test case', () => {
    expect(source).toContain('solution');
    expect(source).toContain('case-1');
    expect(source).toContain('case-2');
  });

  it('emits the shared JSON-line output protocol', () => {
    expect(source).toContain('id');
    expect(source).toContain('output');
    expect(source).toContain('error');
  });

  it('is deterministic for identical input', () => {
    expect(build(CANDIDATE_MARKER, TESTS, SIGNATURE)).toBe(source);
  });
});
