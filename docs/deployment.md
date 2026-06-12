# Deployment Pipeline — dev / test / prod

How Karworks is built, shipped, and operated across three environments.

```
            ┌──────────────┐   push main    ┌─────────────┐  auto   ┌──────────┐
 developer ─┤  ci.yml      ├───────────────►│ deploy.yml  ├────────►│   TEST   │
            │ lint·build·  │                │ build imgs  │         │ (staging)│
            │ test (PRs +  │   push tag v*  │ → GHCR      │ manual  ├──────────┤
            │ main)        ├───────────────►│             ├────────►│   PROD   │
            └──────────────┘                └─────────────┘ approval└──────────┘
```

## The three environments

| | **dev** | **test** (staging) | **prod** |
|---|---|---|---|
| What runs | apps natively (`npm run dev`), infra in Docker | full stack from registry images | full stack from registry images |
| Compose file | `deploy/docker-compose.dev.yml` | `deploy/docker-compose.deploy.yml` | `deploy/docker-compose.deploy.yml` |
| Env source | `backend/.env`, `frontend/.env.local` | `deploy/env/test.env` (on host) | `deploy/env/prod.env` (on host) |
| Image tags | — | `backend:main`, `frontend:test` | `backend:vX.Y.Z`, `frontend:vX.Y.Z-prod` |
| Deploys | n/a | **automatic** on every push to `main` | **on release tags `v*`**, behind a manual approval |
| NODE_ENV | development | production | production |
| Clerk instance | dev keys | a separate test instance | the production instance |
| Swagger | on | on (`ENABLE_SWAGGER=true`) | off |

`NODE_ENV=production` in **both** test and prod means the boot-time env
validation (`production-env.ts`) and all production code paths run identically
on staging — test exists to catch exactly the failures prod would have.
The environments differ only in env values (`SENTRY_ENVIRONMENT=test|production`
tags errors per environment).

## Image strategy — the one non-obvious design decision

- **Backend: build once, promote many.** The image is environment-agnostic;
  all behaviour comes from runtime env vars. Every commit on `main` publishes
  `backend:main` + `backend:sha-<sha>`; a release tag publishes
  `backend:vX.Y.Z`. The digest you verified on test is the digest prod runs.
- **Frontend: built per environment.** Next.js inlines `NEXT_PUBLIC_*` values
  into the JS bundle **at build time** — they cannot be changed at run time.
  So `deploy.yml` builds `frontend:test` with the *test* GitHub Environment's
  public variables and `frontend:vX.Y.Z-prod` with the *production* ones.
  Server-side secrets (`CLERK_SECRET_KEY`) are NOT baked; they're injected at
  run time via compose.

Both Dockerfiles are multi-stage on `node:22-slim` (Debian, not Alpine —
Prisma's default engines need glibc/openssl), run as the non-root `node`
user, and carry container HEALTHCHECKs (backend → `/health`, frontend → `/`).
The backend image re-runs `prisma generate` in the runtime stage so engine
binaries always match the final layer, and keeps the Prisma CLI so the same
image runs migrations. (Known trade-off: that makes the image large, ~2.8 GB
uncompressed; trimming it is a tracked optimization, not a blocker.)

## One-time setup

### GitHub (Settings → Environments)
Create environments **`test`** and **`production`**; on `production` add
**Required reviewers** — that is the manual prod gate.

Per environment, set **variables**:
`NEXT_PUBLIC_BACKEND_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
`NEXT_PUBLIC_ELEVENLABS_AGENT_ID`, `NEXT_PUBLIC_SENTRY_DSN` (optional),
and `DEPLOY_VIA_SSH=true` once a host exists.

Per environment, set **secrets** (only needed for SSH auto-deploy):
`DEPLOY_SSH_HOST`, `DEPLOY_SSH_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_DIR`.

### Each host (test, prod)
1. Install Docker + compose plugin; `git clone` the repo into `DEPLOY_DIR`.
2. `cp deploy/env/test.env.example deploy/env/test.env` (or `prod.env`) and
   fill it in — images, `POSTGRES_PASSWORD`, Clerk keys, provider keys.
   These files are gitignored; they are the single source of environment truth.
3. Put a TLS reverse proxy (Caddy/nginx) in front: apps bind to
   `127.0.0.1:3000/3001` only.
4. Point DNS + Clerk instance + webhook URLs (Clerk → `/webhooks/clerk`,
   ElevenLabs → `/webhooks/elevenlabs/conversation-completed`) at the public
   API origin.

## Operating it

### Day-to-day development (dev)
```bash
docker compose -f deploy/docker-compose.dev.yml up -d        # postgres + redis
docker compose -f deploy/docker-compose.dev.yml --profile piston up -d  # + code runner
cd backend  && npm run start:dev
cd frontend && npm run dev
```

### Ship to test
Merge/push to `main`. `ci.yml` runs the quality gate; `deploy.yml` builds and
pushes images, then (with SSH configured) deploys: `pull` → one-shot
`prisma migrate deploy` → `up -d` → asserts `GET /health/ready`.

### Ship to prod
```bash
git tag v1.4.0 && git push origin v1.4.0
```
The `production` environment holds the run until a reviewer approves in the
GitHub UI. Same sequence as test, but image tags are pinned to the release
(`sed` into `deploy/env/prod.env` on the host), so the running version is
always inspectable from the env file.

### Manual deploy / no SSH configured
The workflow still builds + pushes images and prints the manual steps:
```bash
cd $DEPLOY_DIR && git fetch && git checkout <sha-or-tag>
docker compose --env-file deploy/env/test.env -f deploy/docker-compose.deploy.yml -p karworks-test pull
docker compose --env-file deploy/env/test.env -f deploy/docker-compose.deploy.yml -p karworks-test run --rm backend npx prisma migrate deploy
docker compose --env-file deploy/env/test.env -f deploy/docker-compose.deploy.yml -p karworks-test up -d --remove-orphans
curl -fsS http://127.0.0.1:3000/health/ready
```
(Substitute `prod.env` / `karworks-prod` for prod.)

### Rollback
Images are immutable and retained in GHCR:
1. Pin the previous tags in `deploy/env/<env>.env`
   (`BACKEND_IMAGE=...backend:v1.3.0`, `FRONTEND_IMAGE=...frontend:v1.3.0-prod`),
2. `pull` + `up -d` (same commands as above, skip the migrate step),
3. or simply re-run `deploy.yml` via *workflow_dispatch* from the old tag.

Migrations are additive by convention in this repo, so rolling the app back
one version ahead of the schema is safe. Never roll back the database itself
without a restore plan.

### Re-deploy / ad-hoc
`Actions → Deploy → Run workflow` and pick `test` or `prod`.

## What the deploy actually does (order matters)

1. **Build + push** images to GHCR (`ghcr.io/<owner>/<repo>/{backend,frontend}`).
2. **Migrate first**: `docker compose run --rm backend npx prisma migrate deploy`
   applies pending migrations using the env file's `DATABASE_URL` *before* the
   new code starts (additive-migration convention makes old-code/new-schema
   overlap safe).
3. **Swap containers**: `up -d --remove-orphans` recreates only changed
   services.
4. **Verify**: `GET /health/ready` must return 200 (it pings Postgres and, when
   configured, Redis) or the workflow fails loudly.

## Backing services

The deploy compose ships Postgres 16 + Redis 7 with named volumes
(`pg-data`, `redis-data`, plus `uploads` for local-file storage). For prod,
prefer a **managed Postgres** (set `DATABASE_URL` in `prod.env` and start only
`backend frontend`): you get automated backups/PITR, which the self-hosted
container does not provide. If you stay self-hosted, schedule `pg_dump` off the
volume — that is on you.

Piston (code execution) runs as its own host/VM (`PISTON_BASE_URL`); it is
unauthenticated by design and must never be publicly reachable.

## CI quality gate (unchanged, plus one addition)

`ci.yml` still runs lint/build/tests for both apps on every PR/push, plus the
opt-in E2E. It now also runs the **JSX stray-space gate**
(`frontend/scripts/find-stray-space-nodes.js`) which fails the build if a
`{" "}` text node appears inside table structures or Slot/`asChild` parents —
the class of bug that passes type-checking but crashes React at runtime.
