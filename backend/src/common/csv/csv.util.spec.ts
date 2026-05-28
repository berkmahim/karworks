import { csvCell, toCsvRow } from './csv.util';

describe('csvCell', () => {
  it('wraps plain values in double quotes', () => {
    expect(csvCell('hello')).toBe('"hello"');
    expect(csvCell(85)).toBe('"85"');
  });

  it('renders null/undefined as an empty quoted cell', () => {
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });

  it('doubles embedded quotes (RFC-4180)', () => {
    expect(csvCell('a "quoted" word')).toBe('"a ""quoted"" word"');
  });

  it('keeps commas and newlines safely inside the quoted cell', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
  });

  // ── Formula-injection neutralization ─────────────────────────────────────
  it.each(['=', '+', '-', '@'])(
    'prefixes a leading %s with a single quote so spreadsheets treat it as text',
    (trigger) => {
      const payload = `${trigger}cmd|'/c calc'!A1`;
      expect(csvCell(payload)).toBe(`"'${payload}"`);
    },
  );

  it('neutralizes a leading TAB/CR that Excel would trim onto a formula', () => {
    expect(csvCell('\t=1+1')).toBe(`"'\t=1+1"`);
    expect(csvCell('\r=1+1')).toBe(`"'\r=1+1"`);
  });

  it('neutralizes a malicious email local-part used as a candidate label', () => {
    // candidateLabel is derived from the candidate-controlled email local part.
    expect(csvCell('=HYPERLINK("http://evil")')).toBe(
      '"\'=HYPERLINK(""http://evil"")"',
    );
  });

  it('does not prefix values that merely CONTAIN a trigger later', () => {
    expect(csvCell('a=b')).toBe('"a=b"');
    expect(csvCell('role-backend')).toBe('"role-backend"');
  });
});

describe('toCsvRow', () => {
  it('serializes a mixed row and joins with commas', () => {
    expect(toCsvRow(['name', 42, null, '=evil'])).toBe(
      '"name","42","","\'=evil"',
    );
  });
});
