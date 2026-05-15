import type { HarnessTestInput } from './common';

/**
 * Function-signature harness for Python 3 submissions.
 *
 * Same protocol as the JS harness — one JSON line per test on stdout —
 * just expressed in Python. Differences worth noting:
 *
 *   - Python's `json` module is strict: it can't serialise sets,
 *     bytes, or arbitrary objects. The harness falls back to `str(...)`
 *     in those cases so a candidate returning a set doesn't crash the
 *     harness itself. The string form will then fail the equality
 *     check on the backend (correctly — they should have returned a
 *     list or sorted form).
 *
 *   - We name everything inside the harness with a leading underscore
 *     so it doesn't collide with candidate variables. Wrapping in a
 *     function (`__run_harness()`) keeps the harness's imports out of
 *     the candidate's namespace too.
 *
 *   - `traceback.format_exc()` returns a multi-line string; we keep
 *     the last few lines (closest to the candidate's code) and discard
 *     the harness frames. Same shape the JS harness uses.
 *
 *   - `time.perf_counter_ns()` is the Python equivalent of
 *     `process.hrtime.bigint()` — monotonic, nanosecond resolution.
 */
export function buildPythonHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
): string {
  // Python's json.dumps produces output Python's json.loads consumes —
  // so we can embed the test list as a Python literal by going through
  // JSON. Booleans are normalised (true→True) by json.loads, lists
  // remain lists, etc.
  const testsJson = JSON.stringify(tests);

  return `${candidateSource}

# ─────────────── HARNESS (do not edit, evaluator-injected) ───────────────
def __run_harness():
    import json as __json
    import sys as __sys
    import time as __time
    import traceback as __traceback

    __TESTS = __json.loads(${JSON.stringify(testsJson)})

    # Look up the candidate's solution function. We do this once at the
    # top so a missing definition fails fast with a clear message
    # rather than throwing the same error N times.
    __fn = globals().get("solution")
    if not callable(__fn):
        __sys.stdout.write(__json.dumps({
            "__harnessError": True,
            "message": "No 'solution' function found. Make sure your function is named 'solution'.",
        }) + "\\n")
        return

    for __t in __TESTS:
        __start = __time.perf_counter_ns()
        __result = None
        __error = None
        try:
            __result = __fn(*__t["args"])
        except BaseException:
            # format_exc() returns the full stack — trim to the last
            # ~4 lines so the candidate sees their own frame at the
            # top of the error, not 20 lines of harness internals.
            __error = "\\n".join(__traceback.format_exc().rstrip().split("\\n")[-4:])
        __end = __time.perf_counter_ns()
        __runtime_ms = (__end - __start) / 1e6

        # Try strict JSON encoding first; fall back to str() so an
        # un-encodable return doesn't kill the entire run. The backend
        # equality check will still fail — exactly what we want.
        if __error is None:
            try:
                __output = __json.dumps(__result)
            except (TypeError, ValueError):
                __output = str(__result)
        else:
            __output = None

        __sys.stdout.write(__json.dumps({
            "id": __t["id"],
            "output": __output,
            "error": __error,
            "runtimeMs": round(__runtime_ms, 2),
        }) + "\\n")

__run_harness()
`;
}
