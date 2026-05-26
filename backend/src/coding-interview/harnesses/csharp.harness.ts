import type { FunctionTypeSignature, HarnessTestInput } from './common';

const CSHARP_TYPES: Record<string, string> = {
  int: 'int',
  long: 'long',
  double: 'double',
  boolean: 'bool',
  string: 'string',
  'int[]': 'int[]',
  'string[]': 'string[]',
  'double[]': 'double[]',
  'boolean[]': 'bool[]',
  'int[][]': 'int[][]',
  'string[][]': 'string[][]',
};

export function buildCSharpHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
  signature: FunctionTypeSignature,
): string {
  const testsJson = JSON.stringify(tests);
  const args = signature.params.map(
    (p, i) => `Coerce<${CSHARP_TYPES[p]}>(test.Args[${i}], "${p}")`,
  );
  const returnType = CSHARP_TYPES[signature.returns];

  return `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text.Json;

${candidateSource}

public class MainClass {
  public static void Main(string[] args) {
    var tests = JsonSerializer.Deserialize<List<HarnessTest>>(${JSON.stringify(testsJson)});
    foreach (var test in tests ?? new List<HarnessTest>()) {
      var sw = Stopwatch.StartNew();
      string output = null;
      string error = null;
      try {
        ${returnType} value = Solution.Solution(${args.join(', ')});
        output = JsonSerializer.Serialize(value);
      } catch (Exception ex) {
        error = ex.GetType().Name + ": " + ex.Message;
      }
      sw.Stop();
      Console.WriteLine(JsonSerializer.Serialize(new {
        id = test.Id,
        output,
        error,
        runtimeMs = Math.Round(sw.Elapsed.TotalMilliseconds, 2)
      }));
    }
  }

  static T Coerce<T>(JsonElement value, string type) {
    return JsonSerializer.Deserialize<T>(value.GetRawText());
  }
}

public class HarnessTest {
  public string Id { get; set; }
  public JsonElement[] Args { get; set; }
}
`;
}
