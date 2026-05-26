import type { FunctionTypeSignature, HarnessTestInput } from './common';

const JAVA_TYPES: Record<string, string> = {
  int: 'int',
  long: 'long',
  double: 'double',
  boolean: 'boolean',
  string: 'String',
  'int[]': 'int[]',
  'string[]': 'String[]',
  'double[]': 'double[]',
  'boolean[]': 'boolean[]',
  'int[][]': 'int[][]',
  'string[][]': 'String[][]',
};

export function buildJavaHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
  signature: FunctionTypeSignature,
): string {
  const testsJson = JSON.stringify(tests);
  const paramTypes = signature.params.map((p) => JAVA_TYPES[p]);
  const returnType = JAVA_TYPES[signature.returns];
  const args = paramTypes.map(
    (type, i) =>
      `(${type}) __coerce(__args.get(${i}), "${signature.params[i]}")`,
  );

  return `${candidateSource}

// ─────────────── HARNESS (do not edit, evaluator-injected) ───────────────
public class Main {
  public static void main(String[] args) throws Exception {
    var __tests = MiniJson.parseArray(${JSON.stringify(testsJson)});
    for (Object __raw : __tests) {
      var __t = (java.util.Map<String, Object>) __raw;
      var __args = (java.util.List<Object>) __t.get("args");
      long __start = System.nanoTime();
      Object __result = null;
      String __error = null;
      try {
        ${returnType} __value = Solution.solution(${args.join(', ')});
        __result = __value;
      } catch (Throwable __e) {
        __error = __e.toString();
      }
      double __runtimeMs = (System.nanoTime() - __start) / 1_000_000.0;
      System.out.println(MiniJson.stringifyRow((String)__t.get("id"), __error == null ? MiniJson.stringify(__result) : null, __error, __runtimeMs));
    }
  }

  static Object __coerce(Object v, String type) {
    if (type.equals("int")) return ((Number)v).intValue();
    if (type.equals("long")) return ((Number)v).longValue();
    if (type.equals("double")) return ((Number)v).doubleValue();
    if (type.equals("boolean")) return (Boolean)v;
    if (type.equals("string")) return (String)v;
    var list = (java.util.List<Object>) v;
    if (type.equals("int[]")) return list.stream().mapToInt(x -> ((Number)x).intValue()).toArray();
    if (type.equals("double[]")) return list.stream().mapToDouble(x -> ((Number)x).doubleValue()).toArray();
    if (type.equals("boolean[]")) { boolean[] out = new boolean[list.size()]; for (int i=0;i<list.size();i++) out[i]=(Boolean)list.get(i); return out; }
    if (type.equals("string[]")) return list.toArray(new String[0]);
    if (type.equals("int[][]")) { int[][] out = new int[list.size()][]; for (int i=0;i<list.size();i++) out[i]=(int[])__coerce(list.get(i), "int[]"); return out; }
    if (type.equals("string[][]")) { String[][] out = new String[list.size()][]; for (int i=0;i<list.size();i++) out[i]=(String[])__coerce(list.get(i), "string[]"); return out; }
    throw new IllegalArgumentException("Unsupported type " + type);
  }
}

class MiniJson {
  static java.util.List<Object> parseArray(String s) { return new Parser(s).array(); }
  static String stringifyRow(String id, String output, String error, double runtimeMs) {
    return "{\\"id\\":" + stringify(id) + ",\\"output\\":" + (output == null ? "null" : stringify(output)) + ",\\"error\\":" + (error == null ? "null" : stringify(error)) + ",\\"runtimeMs\\":" + Math.round(runtimeMs * 100.0) / 100.0 + "}";
  }
  static String stringify(Object v) {
    if (v == null) return "null";
    if (v instanceof String s) return "\\"" + s.replace("\\\\","\\\\\\\\").replace("\\"","\\\\\\"") + "\\"";
    if (v instanceof Number || v instanceof Boolean) return String.valueOf(v);
    if (v instanceof int[] a) { var l=new java.util.ArrayList<Object>(); for(int x:a) l.add(x); return stringify(l); }
    if (v instanceof long[] a) { var l=new java.util.ArrayList<Object>(); for(long x:a) l.add(x); return stringify(l); }
    if (v instanceof double[] a) { var l=new java.util.ArrayList<Object>(); for(double x:a) l.add(x); return stringify(l); }
    if (v instanceof boolean[] a) { var l=new java.util.ArrayList<Object>(); for(boolean x:a) l.add(x); return stringify(l); }
    if (v instanceof Object[] a) return stringify(java.util.Arrays.asList(a));
    if (v instanceof java.util.List<?> l) { var parts=new java.util.ArrayList<String>(); for(Object x:l) parts.add(stringify(x)); return "[" + String.join(",", parts) + "]"; }
    return stringify(String.valueOf(v));
  }
  static class Parser {
    final String s; int i=0; Parser(String s){this.s=s;}
    java.util.List<Object> array(){ ws(); i++; var out=new java.util.ArrayList<Object>(); ws(); if(s.charAt(i)==']'){i++; return out;} while(true){ out.add(value()); ws(); if(s.charAt(i)==']'){i++; return out;} i++; } }
    Object value(){ ws(); char c=s.charAt(i); if(c=='"') return str(); if(c=='[') return array(); if(c=='t'){i+=4; return true;} if(c=='f'){i+=5; return false;} if(c=='n'){i+=4; return null;} return num(); }
    String str(){ i++; var b=new StringBuilder(); while(s.charAt(i)!='"'){ char c=s.charAt(i++); if(c=='\\\\') c=s.charAt(i++); b.append(c); } i++; return b.toString(); }
    Number num(){ int j=i; while(i<s.length() && "-0123456789.eE".indexOf(s.charAt(i))>=0) i++; String n=s.substring(j,i); return n.contains(".") || n.contains("e") || n.contains("E") ? Double.parseDouble(n) : Long.parseLong(n); }
    void ws(){ while(i<s.length() && Character.isWhitespace(s.charAt(i))) i++; }
  }
}
`;
}
