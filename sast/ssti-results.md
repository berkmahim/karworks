# SSTI Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Rendering sites analyzed: 1 (the recruiter email-template `render()`)
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 1
- Needs Manual Review: 0

**Severity roll-up:** Critical 0 · High 0 · Medium 0 · Low 0.

**Recon result — no server-side template engine is present.** A repo-wide search
for classic SSTI sinks (`render_template_string`, `Environment().from_string`,
`Handlebars.compile`, `ejs.render`, `nunjucks.renderString`, `pug.render`,
`_.template`, `Liquid`, `Mustache`, `createTemplate`, `Blade::render`, Go
`template.Parse`, etc.) returned **zero** genuine matches. The only `.compile()`
hits are NestJS `Test.createTestingModule().compile()` calls in `*.spec.ts`
files (test-module compilation, unrelated to text templating). The backend is a
JSON REST API with no HTML view layer; the frontend is Next.js 16 / React 19,
whose JSX auto-escapes interpolated values and is **not** a classic SSTI engine
(user input becomes escaped text nodes, not evaluated template syntax).

The one substitution-like surface — the recruiter email-template `render()` —
is assessed below and is a plain regex string replace, not a template engine.

## Findings

### [NOT VULNERABLE] Recruiter email-template `render()` (`{{token}}` substitution)
- **File**: `backend/src/jobs/email-templates.service.ts` (lines 158-168; core at 162-163)
- **Endpoint / function**: `EmailTemplatesService.render()`. Templates are recruiter-authored (`subject`/`body`) and org-scoped; render substitutes documented vars such as `{{jobTitle}}`, `{{candidateEmail}}`, `{{link}}`.
- **Template engine**: **None** — hand-rolled `String.prototype.replace` (no Handlebars/EJS/Nunjucks/Pug/Mustache/Liquid; no `eval`/`Function`).
- **Issue considered**: Recruiter-controlled `template.body`/`template.subject` are interpolated with per-send values — could a crafted `{{...}}` expression be evaluated (SSTI) rather than merely substituted?
- **Reason (Not Vulnerable)**: The implementation is:
  ```ts
  const interpolate = (text: string) =>
    text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? '');
  ```
  This is a literal string `.replace()` with:
  - a **`\w+`-only** capture — the token name may contain only `[A-Za-z0-9_]`, so expression syntax like `{{7*7}}`, `{{config.__class__…}}`, `{{_self.env…}}`, or `{{range.constructor(…)}}` does **not** even match the pattern and is left in the string verbatim (never evaluated);
  - a replacement that performs a **plain dictionary lookup** `vars[key] ?? ''` — the matched key is used only to index a caller-supplied `Record<string,string>`; it is never compiled, `eval`'d, or passed to any engine. Unknown tokens deliberately become `''`. There is no code-evaluation path whatsoever, so neither recruiter-authored template text nor the substituted values can achieve template execution.
- **Taint trace**: `dto.body`/`dto.subject` (recruiter input) → stored `EmailTemplate.body/subject` → `render()` → `text.replace(/\{\{(\w+)\}\}/g, key => vars[key] ?? '')`. Input reaches the replace, but the engine-less, `\w+`-gated, lookup-only substitution provides no evaluation sink.
- **Impact**: None (no SSTI/RCE). Note for other passes: the rendered output is delivered as **email**, not reflected into a server-rendered HTML page here, so this is also not a server-side XSS sink; any HTML-context escaping concern would belong to the email/rendering layer, not to SSTI.
- **Remediation**: None required. If a real template engine is ever introduced for emails, use a logic-less/sandboxed one (e.g., Mustache) and never compile recruiter/candidate input as the template string.
- **Proof-of-concept payload** (should demonstrate NON-execution — the classic probes are inert here):
  ```
  # As a recruiter, save a template body containing engine probes, then render/preview it.
  # Jinja/Twig/Nunjucks/Handlebars probes all fail to evaluate:
  Body: "Hi, result={{7*7}} cfg={{config}} exec={{_self.env.getFilter('id')}}"
  # Expected rendered body (verbatim, no evaluation; none match /\{\{(\w+)\}\}/ except
  # {{config}}, which is a bare word not in the vars dict → replaced with ''):
  #   "Hi, result={{7*7}} cfg= exec={{_self.env.getFilter('id')}}"
  # i.e. {{7*7}} => 49 would prove SSTI; here it stays "{{7*7}}". Not vulnerable.
  ```
