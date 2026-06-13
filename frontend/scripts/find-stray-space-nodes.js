/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * One-off diagnostic: find `{" "}` JSX expression children in positions that
 * break React at runtime (they pass build/lint/typecheck):
 *   1. children of table-structural elements (table/thead/tbody/tfoot/tr and
 *      the shadcn wrappers that render them) — text nodes are invalid DOM
 *      there and trigger React hydration errors;
 *   2. children of an `asChild` element (Radix Slot) — Slot requires exactly
 *      one child, so an extra text node throws React.Children.only;
 *   3. any asChild element with more than one non-whitespace child (broader
 *      Children.only detection, reported but not auto-fixable).
 *
 * Usage: node scripts/find-stray-space-nodes.js [--fix]
 * With --fix it deletes the offending `{" "}` nodes (cases 1 and 2 only).
 */
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const TABLE_PARENTS = new Set([
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup',
  'Table', 'TableHeader', 'TableBody', 'TableFooter', 'TableRow',
]);

const FIX = process.argv.includes('--fix');
const roots = ['app', 'components'].map((d) => path.join(process.cwd(), d));

function* walkFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full);
    else if (entry.name.endsWith('.tsx')) yield full;
  }
}

function tagName(opening) {
  return opening.tagName.getText();
}

function hasAsChild(opening) {
  return opening.attributes.properties.some(
    (p) => ts.isJsxAttribute(p) && p.name.getText() === 'asChild',
  );
}

/** A JsxExpression child that is exactly the string literal " ". */
function isSpaceExpr(child) {
  return (
    ts.isJsxExpression(child) &&
    child.expression !== undefined &&
    ts.isStringLiteral(child.expression) &&
    child.expression.text === ' '
  );
}

/**
 * Whitespace-only JsxText is only stripped by the JSX transform when it spans a
 * NEWLINE. Same-line whitespace between two elements (e.g. `</td> <td>`) is
 * preserved as a `" "` text node — which is just as invalid a child of a table
 * structure as `{" "}`, and the original gap that let a crash through CI.
 */
function isPreservedWhitespaceText(child) {
  return (
    ts.isJsxText(child) &&
    child.text.trim().length === 0 &&
    !child.text.includes('\n')
  );
}

/** A child that renders to a real node (element, non-empty text, or expression). */
function isRealChild(child) {
  if (ts.isJsxText(child)) return child.text.trim().length > 0;
  if (ts.isJsxExpression(child)) return child.expression !== undefined;
  return true;
}

const findings = [];

for (const root of roots) {
  for (const file of walkFiles(root)) {
    const text = fs.readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const rel = path.relative(process.cwd(), file);

    const visit = (node) => {
      if (ts.isJsxElement(node)) {
        const name = tagName(node.openingElement);
        const asChild = hasAsChild(node.openingElement);
        const children = node.children;

        for (const child of children) {
          const exprSpace = isSpaceExpr(child);
          const textSpace = isPreservedWhitespaceText(child);
          if (!exprSpace && !textSpace) continue;
          // Expression nodes ({" "}) skip leading trivia with getStart(); for a
          // whitespace JsxText the token *is* the whitespace, so use its full span.
          const start = exprSpace ? child.getStart() : child.getFullStart();
          const end = child.getEnd();
          const { line } = sf.getLineAndCharacterOfPosition(start);
          if (TABLE_PARENTS.has(name)) {
            findings.push({ file: rel, line: line + 1, kind: textSpace ? 'table-text' : 'table', parent: name, start, end });
          } else if (asChild && exprSpace) {
            // Same-line text between asChild children is already covered by the
            // asChild-multi (Children.only) check below.
            findings.push({ file: rel, line: line + 1, kind: 'asChild', parent: name, start, end });
          }
        }

        if (asChild) {
          const real = children.filter(isRealChild);
          const spaceless = real.filter((c) => !isSpaceExpr(c));
          if (real.length > 1 && spaceless.length > 1) {
            const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
            findings.push({ file: rel, line: line + 1, kind: 'asChild-multi', parent: name });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
}

if (!FIX) {
  for (const f of findings) {
    console.log(`${f.kind.padEnd(13)} ${f.file}:${f.line}  parent=<${f.parent}>`);
  }
  console.log(`\n${findings.length} finding(s).`);
  // Non-zero exit so CI can use this as a gate: these placements pass
  // build/typecheck/lint but crash React at runtime (hydration errors in
  // table structures, React.Children.only in Slot/asChild parents).
  process.exit(findings.length > 0 ? 1 : 0);
}

// --fix: delete table/asChild space nodes, grouped per file, right-to-left.
const byFile = new Map();
for (const f of findings) {
  if (f.kind === 'asChild-multi') continue;
  if (!byFile.has(f.file)) byFile.set(f.file, []);
  byFile.get(f.file).push(f);
}
for (const [rel, list] of byFile) {
  const full = path.join(process.cwd(), rel);
  let text = fs.readFileSync(full, 'utf8');
  list.sort((a, b) => b.start - a.start);
  for (const f of list) {
    text = text.slice(0, f.start) + text.slice(f.end);
  }
  fs.writeFileSync(full, text);
  console.log(`fixed ${list.length} in ${rel}`);
}
console.log('done');
