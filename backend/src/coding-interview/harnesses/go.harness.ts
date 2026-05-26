import type { FunctionTypeSignature, HarnessTestInput } from './common';

const GO_TYPES: Record<string, string> = {
  int: 'int',
  long: 'int64',
  double: 'float64',
  boolean: 'bool',
  string: 'string',
  'int[]': '[]int',
  'string[]': '[]string',
  'double[]': '[]float64',
  'boolean[]': '[]bool',
  'int[][]': '[][]int',
  'string[][]': '[][]string',
};

export function buildGoHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
  signature: FunctionTypeSignature,
): string {
  const testsJson = JSON.stringify(tests);
  const args = signature.params.map(
    (p, i) => `coerce[${GO_TYPES[p]}](t.Args[${i}])`,
  );

  return `package main

import (
  "encoding/json"
  "fmt"
  "math"
  "time"
)

${candidateSource}

// ─────────────── HARNESS (do not edit, evaluator-injected) ───────────────
type __HarnessTest struct {
  Id string \`json:"id"\`
  Args []any \`json:"args"\`
}

func main() {
  var tests []__HarnessTest
  if err := json.Unmarshal([]byte(${JSON.stringify(testsJson)}), &tests); err != nil {
    fmt.Println(\`{"__harnessError":true,"message":"invalid harness tests"}\`)
    return
  }
  for _, t := range tests {
    start := time.Now()
    var output *string
    var errorMessage any = nil
    func() {
      defer func() {
        if r := recover(); r != nil {
          errorMessage = fmt.Sprint(r)
        }
      }()
      result := solution(${args.join(', ')})
      encoded, _ := json.Marshal(result)
      s := string(encoded)
      output = &s
    }()
    runtimeMs := float64(time.Since(start).Microseconds()) / 1000
    row, _ := json.Marshal(map[string]any{
      "id": t.Id,
      "output": output,
      "error": errorMessage,
      "runtimeMs": math.Round(runtimeMs * 100) / 100,
    })
    fmt.Println(string(row))
  }
}

func coerce[T any](v any) T {
  raw, _ := json.Marshal(v)
  var out T
  _ = json.Unmarshal(raw, &out)
  return out
}
`;
}
