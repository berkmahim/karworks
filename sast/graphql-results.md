# GraphQL Injection Analysis Results: Karworks (AI Video Interview Platform)

No GraphQL technology detected in this codebase.

## Executive Summary
- Candidate sites analyzed: 0
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 0
- Needs Manual Review: 0

## Confirming Evidence

GraphQL is **not used** in this codebase. It is a REST-only NestJS 11 API with a
Next.js 16 frontend (per `sast/architecture.md`). Verification:

- **No GraphQL server framework**: `backend/package.json` declares none of
  `@nestjs/graphql`, `@apollo/server`, `apollo-server-express`, `graphql-yoga`,
  `@graphql-yoga/node`, or `mercurius`. A grep of `backend/src` and the frontend
  source for `graphql`, `apollo`, `buildSchema`, `` gql` ``, and `graphql-tag`
  produced no code usage.
- **No schema artifacts**: no `*.graphql` / `*.graphqls` files exist anywhere in
  `frontend/` or `backend/` (excluding `node_modules`); no GraphQL codegen config.
- **No `/graphql` route or resolver**: controllers are NestJS REST
  (`@Controller()` + `@Get/@Post`); there is no GraphQL endpoint mount, no
  `@Resolver()`, and no `execute`/`graphql()`/gateway-forwarding call.
- **Only incidental string/dependency matches** (not GraphQL usage):
  - `backend/src/candidate-job-posts/candidate-job-posts.service.ts:38` and
    `backend/src/jobs/dto/create-job.dto.ts:190` — the literal skill name
    `'GraphQL'` inside a skills string array / Swagger `example`. Plain data, not
    an operation document.
  - `frontend/package-lock.json` — a transitive `graphql@16.13.2` pulled in by
    `@opentelemetry/instrumentation-graphql` (Sentry/OpenTelemetry). It is
    instrumentation only; no GraphQL client or server is implemented, imported, or
    executed by application code.

Because there is no GraphQL technology, there are no operation-document construction
sites to trace, and Phases 2-3 (taint tracing) are not applicable.
