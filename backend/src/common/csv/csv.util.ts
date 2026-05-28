/**
 * CSV-safe cell serialization shared by every export endpoint.
 *
 * Two independent concerns are handled here — do not collapse them:
 *
 * 1. RFC-4180 quoting. Every cell is wrapped in double quotes and any
 *    embedded quote is doubled, so a comma, newline or quote inside a
 *    value can never break the column structure of the row.
 *
 * 2. Formula-injection (a.k.a. CSV injection / DDE) neutralization. A
 *    cell whose first visible character is one of `= + - @` — or a
 *    leading TAB / CR that Excel trims back onto one of those — is
 *    interpreted by Excel, LibreOffice Calc and Google Sheets as a
 *    FORMULA rather than text. Our exports embed attacker-influenced
 *    values: a candidate's email local-part (`candidateLabel`), free-text
 *    job titles, and audit `action`/`metadata`. A candidate who signs up
 *    as `=cmd|'/c calc'!A1@evil.com` would otherwise get that formula
 *    executed on the recruiter's machine the moment they open the export.
 *    We defuse it by prefixing a single quote — the OWASP-recommended
 *    mitigation — which forces the spreadsheet to treat the cell as
 *    literal text. We only emit non-negative numbers and ISO timestamps,
 *    so prefixing a leading `-` never mangles legitimate numeric data.
 */

// Leading char that turns a cell into a formula in a spreadsheet app.
// \t and \r are included because Excel strips leading whitespace before
// evaluating, so "\t=1+1" is still treated as the formula "=1+1".
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/**
 * Coerce an arbitrary value to a string without ever emitting the
 * `[object Object]` default. Primitives map directly; Dates become ISO;
 * anything else is JSON-serialized so structured values stay readable in
 * the cell rather than collapsing to a useless placeholder.
 */
function stringify(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}

/**
 * Serialize a single value into a CSV-safe, quoted, injection-neutralized
 * cell. Accepts `unknown` so callers can pass mixed string | number |
 * null | Date values without per-call coercion.
 */
export function csvCell(value: unknown): string {
  const str = stringify(value);
  const defused = FORMULA_TRIGGER.test(str) ? `'${str}` : str;
  return `"${defused.replace(/"/g, '""')}"`;
}

/** Serialize a row of values into a CSV line (no trailing newline). */
export function toCsvRow(values: readonly unknown[]): string {
  return values.map(csvCell).join(',');
}
