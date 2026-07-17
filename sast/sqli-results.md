# SQLi Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Construction sites analyzed: 2
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 2
- Needs Manual Review: 0

**Severity roll-up:** Critical 0 · High 0 · Medium 0 · Low 0.

The backend uses Prisma 5.22 against a single PostgreSQL datasource. Prisma's
query-builder API (`findMany`, `findFirst`, `findUnique`, `create`, `update`,
`updateMany`, `delete`, `$transaction`) parameterizes by default and was **not**
in scope for flagging. A repo-wide search for the only injectable Prisma raw
APIs — `$queryRawUnsafe` / `$executeRawUnsafe` and any string-concatenated or
interpolated SQL — returned **zero** results (`no Unsafe raw calls anywhere`).
Only two raw-SQL construction sites exist, both using Prisma's **tagged-template**
form (`` $queryRaw`...` `` / `` $executeRaw`...` ``), where every `${...}`
placeholder is compiled to a bound parameter (`$1`, `$2`, …) rather than
concatenated into the SQL text. Both are Not Vulnerable.

## Findings

### [NOT VULNERABLE] Coupon atomic-claim `$executeRaw` (`${code}` interpolation)
- **File**: `backend/src/coupons/coupons.service.ts` (lines 61-68)
- **Endpoint / function**: `CouponsService.redeem()` → `POST /coupons/redeem` (Clerk-authed, hard rate-limited)
- **Issue considered**: A user-supplied coupon code (`rawCode` from the request body → `normalize()` → `code`) is embedded via `${code}` into a raw `UPDATE "Coupon" … WHERE "code" = ${code}` statement.
- **Reason (Not Vulnerable)**: The call is Prisma's **tagged-template** `` tx.$executeRaw`…` `` (backtick tag, *not* `$executeRawUnsafe(...)` and *not* a built string). Prisma converts each `${code}` in a tagged template into a parameterized placeholder bound out-of-band, exactly like `` prisma.$queryRaw`… id = ${id}` `` in the skill's "patterns that prevent SQLi." The surrounding identifiers (`"Coupon"`, `"code"`, `"redemptionCount"`, `"maxRedemptions"`) are static string literals — no dynamic identifier/`ORDER BY` interpolation. The column-vs-column comparison (`"redemptionCount" < "maxRedemptions"`) is why raw SQL is used at all; the only interpolated value, `code`, is a bound parameter.
- **Taint trace**: `req.body.code` → `CouponsService.redeem(userId, rawCode)` → `code = this.normalize(rawCode)` → `` tx.$executeRaw`… WHERE "code" = ${code} …` `` (bound parameter `$1`). User input reaches the query but only as a parameter value, never as SQL syntax.
- **Impact**: None. A payload such as `code=' OR '1'='1` is compared literally against the `code` column and matches no row (0 rows affected → generic "not valid" error).
- **Remediation**: None required. Keep using the tagged-template form; never migrate this to `$executeRawUnsafe`.
- **Dynamic Test** (should confirm NON-exploitability — expect a generic rejection, never a mass increment or SQL error):
  ```
  # Auth required (Clerk bearer). The redeem body carries the code.
  curl -sS -X POST https://<host>/coupons/redeem \
       -H "Authorization: Bearer <clerk_jwt>" \
       -H "Content-Type: application/json" \
       -d '{"code":"'"'"' OR 1=1 -- "}'
  # Expected: 400 {"message":"This coupon code is not valid."} — the value is a
  # bound parameter, so no rows update and no SQL error/oracle is exposed.
  # sqlmap (should report the parameter is NOT injectable):
  sqlmap -u "https://<host>/coupons/redeem" --method POST \
         --headers="Authorization: Bearer <clerk_jwt>" \
         --data='{"code":"TEST"}' -p code --dbms=postgresql --batch
  ```

### [NOT VULNERABLE] Health readiness `$queryRaw` (`SELECT 1`)
- **File**: `backend/src/health/health.service.ts` (line 77)
- **Endpoint / function**: `HealthService.pingDatabase()` → `GET /health/ready`
- **Issue considered**: A raw `$queryRaw` DB probe on an unauthenticated endpoint.
- **Reason (Not Vulnerable)**: The statement is a static tagged template `` this.prisma.$queryRaw`SELECT 1` `` with **no interpolation of any kind** — no `${...}`, no variable, no request-derived value. There is no attack surface: the query text is fully constant.
- **Taint trace**: None. No user input flows into the query.
- **Impact**: None.
- **Remediation**: None required.
- **Dynamic Test**:
  ```
  # Endpoint takes no query/body parameters that reach SQL; nothing to fuzz.
  curl -sS https://<host>/health/ready
  # Expected: 200 {"status":"ok","checks":[{"name":"database","ok":true}, …]}.
  ```
