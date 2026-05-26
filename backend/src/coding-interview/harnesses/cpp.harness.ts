import type {
  FunctionTypeSignature,
  HarnessTestInput,
  TypeDescriptor,
} from './common';

// Note: this harness passes args as C++ brace-init lists and relies on the
// candidate's `solution(...)` parameter types + template inference, so it does
// not need an explicit TypeDescriptor→C++ type map.

export function buildCppHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
  signature: FunctionTypeSignature,
): string {
  const testCalls = tests
    .map((test, index) => {
      const args = signature.params.map((type, argIndex) =>
        cppLiteral(test.args[argIndex], type),
      );
      return `  runCase("${escapeCpp(test.id)}", ${index + 1}, [&]() { return solution(${args.join(', ')}); });`;
    })
    .join('\n');

  return `#include <bits/stdc++.h>
using namespace std;

${candidateSource}

template <typename T>
string toJsonVector(const vector<T>& xs);

string toJson(const string& s) {
  string out = "\\"";
  for (char c : s) {
    if (c == '\\\\' || c == '"') out += '\\\\';
    out += c;
  }
  out += "\\"";
  return out;
}
string toJson(const char* s) { return toJson(string(s)); }
string toJson(int v) { return to_string(v); }
string toJson(long long v) { return to_string(v); }
string toJson(double v) { ostringstream os; os << v; return os.str(); }
string toJson(bool v) { return v ? "true" : "false"; }
template <typename T>
string toJson(const vector<T>& xs) { return toJsonVector(xs); }
template <typename T>
string toJsonVector(const vector<T>& xs) {
  string out = "[";
  for (size_t i = 0; i < xs.size(); ++i) {
    if (i) out += ",";
    out += toJson(xs[i]);
  }
  out += "]";
  return out;
}
string esc(const string& s) {
  string out;
  for (char c : s) { if (c == '\\\\' || c == '"') out += '\\\\'; out += c; }
  return out;
}
template <typename Fn>
void runCase(const string& id, int, Fn fn) {
  auto start = chrono::steady_clock::now();
  string output = "null";
  string error = "null";
  try {
    auto result = fn();
    output = toJson(toJson(result));
  } catch (const exception& e) {
    error = toJson(string(e.what()));
  } catch (...) {
    error = toJson(string("unknown error"));
  }
  auto end = chrono::steady_clock::now();
  double ms = chrono::duration<double, milli>(end - start).count();
  cout << "{\\"id\\":" << toJson(id) << ",\\"output\\":" << output
       << ",\\"error\\":" << error << ",\\"runtimeMs\\":" << fixed << setprecision(2) << ms << "}" << endl;
}

int main() {
${testCalls}
  return 0;
}
`;
}

function cppLiteral(value: unknown, type: TypeDescriptor): string {
  if (type === 'string') return `"${escapeCpp(String(value))}"`;
  if (type === 'boolean') return value ? 'true' : 'false';
  if (type === 'long') return `${String(value)}LL`;
  if (type === 'int' || type === 'double') return String(value);
  if (!Array.isArray(value)) return '{}';

  const innerType = type.endsWith('[][]')
    ? (type.replace('[][]', '[]') as TypeDescriptor)
    : (type.replace('[]', '') as TypeDescriptor);
  return `{${value.map((item) => cppLiteral(item, innerType)).join(', ')}}`;
}

function escapeCpp(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
