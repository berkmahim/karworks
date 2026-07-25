import type {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from "./api";

/**
 * Deterministic interview plans, keyed by (specialization, difficulty), with
 * a per-discipline fallback when a specialization doesn't have its own
 * outline yet.
 *
 * The ElevenLabs agent's system prompt references these via the
 * `{{interview_plan}}`, `{{interview_subareas_count}}`,
 * `{{max_followups_per_subarea}}`, `{{structured_flow_policy}}`,
 * `{{answer_completion_policy}}`, `{{closing_instruction}}` and
 * `{{pivot_instruction}}` dynamic variables, which are produced by
 * `buildDynamicVariables()` from a `getInterviewPlan(...)` result.
 *
 * The plan is the only thing standing between the agent and the
 * "drill into one thing forever" failure mode we observed in the very
 * first end-to-end run. The agent is instructed to march through these
 * subareas in order, spend at most N follow-ups per subarea, and pivot
 * gracefully when the candidate clearly does not know the topic.
 */

export interface SubArea {
  /** Short title shown in the prompt outline. */
  title: string;
  /** One sentence describing what the agent is probing for. */
  focus: string;
  /** Exact generated opening question. Absent on legacy static plans. */
  primaryQuestion?: string;
  /** Observable evidence the answer should establish. */
  evidenceTarget?: string;
  /** Ordered recruiter-style probes for this question. */
  followUpAngles?: string[];
}

export interface InterviewPlan {
  /** Ordered list of subareas the agent must cover, top to bottom. */
  subareas: SubArea[];
  /**
   * Soft cap on follow-ups per subarea. The agent must move on once it
   * has either probed enough or hit this cap.
   */
  maxFollowupsPerSubarea: number;
}

// ───────────────────────────────────────────────────────────────────────────
// Specialization-specific outlines
// ───────────────────────────────────────────────────────────────────────────

const REACT_SUBAREAS: SubArea[] = [
  {
    title: "Component composition",
    focus:
      "Props, controlled vs uncontrolled components, lifting state, when to extract a component vs keep it inline.",
  },
  {
    title: "Hooks fundamentals",
    focus:
      "useState, useEffect, useMemo, useCallback — when each is and isn't appropriate; rules of hooks; effect cleanup.",
  },
  {
    title: "Rendering and performance",
    focus:
      "Reconciliation, keys, React.memo, avoiding unnecessary re-renders, profiling with the React DevTools.",
  },
  {
    title: "State management at scale",
    focus:
      "Local vs lifted vs global state, Context tradeoffs, Redux/Zustand/RTK Query, server state vs client state, URL as state.",
  },
  {
    title: "Async data and side effects",
    focus:
      "Fetch lifecycles, loading/error/empty states, race conditions on stale responses, suspense and streaming, caching.",
  },
];

const NEXTJS_SUBAREAS: SubArea[] = [
  {
    title: "App Router & routing model",
    focus:
      "File-based routing, layouts, route groups, parallel/intercepting routes, when to colocate vs share.",
  },
  {
    title: "Rendering modes",
    focus:
      "Server vs client components, streaming, ISR, SSG, when each is appropriate, hydration boundaries.",
  },
  {
    title: "Data fetching",
    focus:
      "Server actions, fetch caching/revalidation, request memoization, tags vs paths revalidation, mutations.",
  },
  {
    title: "Performance and Core Web Vitals",
    focus:
      "Bundle size, code-splitting, RSC payload size, image and font optimization, edge vs node runtimes.",
  },
  {
    title: "Production concerns",
    focus:
      "Auth on server vs client, middleware, env handling, observability, deployment trade-offs (Vercel vs self-host).",
  },
];

const VUE_SUBAREAS: SubArea[] = [
  {
    title: "Reactivity model",
    focus:
      "ref vs reactive, computed, watch vs watchEffect, common reactivity traps, reactivity transforms.",
  },
  {
    title: "Component composition",
    focus:
      "Composition API vs Options API, props/emits contracts, slots and scoped slots, provide/inject.",
  },
  {
    title: "State management",
    focus:
      "Pinia stores, when to lift state vs go global, derived state, persistence and SSR-safe stores.",
  },
  {
    title: "Performance",
    focus:
      "Render optimization, v-memo, async components, suspense, large list virtualization.",
  },
  {
    title: "Tooling and ecosystem",
    focus:
      "Vue Router data loading, Nuxt rendering modes, Vite plugins, testing strategy with Vue Test Utils.",
  },
];

const ANGULAR_SUBAREAS: SubArea[] = [
  {
    title: "Modules and standalone components",
    focus:
      "NgModule vs standalone, dependency injection scoping, lazy modules, tree-shakable providers.",
  },
  {
    title: "Change detection",
    focus:
      "Zone.js, OnPush, signals, when to detach detectors, common performance traps.",
  },
  {
    title: "RxJS and async data",
    focus:
      "Hot vs cold observables, switchMap vs concatMap vs mergeMap, error handling, leakage from forgotten subscriptions.",
  },
  {
    title: "Forms",
    focus:
      "Reactive vs template-driven, custom validators, ControlValueAccessor, dynamic forms.",
  },
  {
    title: "Architecture",
    focus:
      "Routing strategies, NgRx vs services, micro-frontend patterns, module federation, testing strategy.",
  },
];

const JAVASCRIPT_SUBAREAS: SubArea[] = [
  {
    title: "Types, coercion and equality",
    focus:
      "Primitive vs reference types, == vs ===, common coercion footguns, NaN, null vs undefined.",
  },
  {
    title: "Closures and scope",
    focus:
      "Lexical scope, closures, hoisting, var/let/const differences, the temporal dead zone.",
  },
  {
    title: "this, prototypes and classes",
    focus:
      "Dynamic this binding, arrow functions, prototype chain, class syntax vs prototypal inheritance.",
  },
  {
    title: "Asynchronous JavaScript",
    focus:
      "Event loop, microtasks vs macrotasks, promises, async/await, error propagation, parallel vs serial awaits.",
  },
  {
    title: "Modern language features",
    focus:
      "Destructuring, spread/rest, modules (ESM vs CJS), iterators/generators, optional chaining and nullish coalescing.",
  },
];

const TYPESCRIPT_SUBAREAS: SubArea[] = [
  {
    title: "Structural typing fundamentals",
    focus:
      "Type vs interface, structural compatibility, narrowing, discriminated unions.",
  },
  {
    title: "Generics",
    focus:
      "Reusable generic functions, constraints, default type parameters, when generics hurt readability.",
  },
  {
    title: "Advanced types",
    focus:
      "Conditional types, mapped types, template literal types, infer, recursion limits.",
  },
  {
    title: "Type-safe runtime boundaries",
    focus:
      "Validating untrusted input (zod/io-ts), branded types, exhaustive checks with never.",
  },
  {
    title: "Tooling and configuration",
    focus:
      "tsconfig flags worth turning on, declaration files, project references, common build pitfalls.",
  },
];

const FRONTEND_SUBAREAS: SubArea[] = [
  {
    title: "HTML, CSS and accessibility",
    focus:
      "Semantic HTML, flex vs grid, specificity, keyboard navigation, ARIA, accessible forms.",
  },
  {
    title: "Browser internals",
    focus:
      "Critical rendering path, repaint vs reflow, layout thrashing, the DOM and CSSOM, painting and compositing.",
  },
  {
    title: "Performance",
    focus:
      "Core Web Vitals, bundle size, code-splitting, lazy loading, image optimization, caching strategies.",
  },
  {
    title: "State and data flow",
    focus:
      "Component-local vs lifted vs global state, derived state, URL state, server-cached state.",
  },
  {
    title: "Cross-cutting concerns",
    focus:
      "Authentication on the client, CSP and XSS, SEO basics, internationalization, error monitoring.",
  },
];

const BACKEND_SUBAREAS: SubArea[] = [
  {
    title: "Service architecture",
    focus:
      "Layering (controller/service/repository), separation of concerns, dependency injection, modular boundaries.",
  },
  {
    title: "Data layer",
    focus:
      "Schema design, normalization, indexes, transactions, N+1 queries, ORM tradeoffs.",
  },
  {
    title: "API design",
    focus:
      "REST vs GraphQL vs RPC, versioning, pagination, idempotency, authentication and authorization, error contracts.",
  },
  {
    title: "Reliability and observability",
    focus:
      "Structured logging, tracing, metrics, retries with backoff, circuit breakers, graceful degradation.",
  },
  {
    title: "Testing strategy",
    focus:
      "Unit vs integration vs end-to-end, mocking external services, test data management, what NOT to test.",
  },
];

const NODEJS_SUBAREAS: SubArea[] = [
  {
    title: "Runtime fundamentals",
    focus:
      "Event loop phases, microtasks, libuv, blocking vs non-blocking, worker threads vs cluster.",
  },
  {
    title: "Streams and backpressure",
    focus:
      "Readable/writable/transform streams, pipeline, when streams beat buffering, common backpressure bugs.",
  },
  {
    title: "Frameworks and middleware",
    focus:
      "Express/Nest/Fastify trade-offs, middleware pipeline, error handling boundaries, request scoping.",
  },
  {
    title: "Persistence",
    focus:
      "Connection pooling, ORM vs raw SQL, transaction boundaries, N+1, migration strategy.",
  },
  {
    title: "Production concerns",
    focus:
      "Graceful shutdown, structured logging, tracing, memory leaks, packaging (Docker), zero-downtime deploys.",
  },
];

const JAVA_SPRING_SUBAREAS: SubArea[] = [
  {
    title: "Java and JVM fundamentals",
    focus:
      "Memory model (heap/stack), GC basics, the Java memory model for concurrency, common collections.",
  },
  {
    title: "Spring framework",
    focus:
      "Spring Boot autoconfiguration, IoC and dependency injection, transactional boundaries, profiles, configuration.",
  },
  {
    title: "Persistence with JPA and Hibernate",
    focus:
      "Entity lifecycle, lazy vs eager fetching, N+1 problem, JPQL vs native SQL, transaction propagation.",
  },
  {
    title: "Concurrency and async",
    focus:
      "ExecutorService, CompletableFuture, virtual threads, synchronization primitives, thread-safety in Spring beans.",
  },
  {
    title: "Testing",
    focus:
      "JUnit 5, Mockito, Spring slice tests, Testcontainers for integration, what to test at each level.",
  },
];

const PYTHON_DJANGO_SUBAREAS: SubArea[] = [
  {
    title: "Django ORM",
    focus:
      "QuerySet laziness, select_related vs prefetch_related, N+1, transactions and atomic blocks.",
  },
  {
    title: "Models and migrations",
    focus:
      "Schema design, custom managers, migration safety on large tables, data vs schema migrations.",
  },
  {
    title: "Views and DRF",
    focus:
      "Function vs class-based views, DRF serializers, permissions, pagination, throttling.",
  },
  {
    title: "Async and background work",
    focus:
      "ASGI vs WSGI, async views, Celery task design, idempotency and retry strategies.",
  },
  {
    title: "Production concerns",
    focus:
      "Settings layout per env, caching, security middlewares, observability, deployment topology.",
  },
];

const PYTHON_FASTAPI_SUBAREAS: SubArea[] = [
  {
    title: "Async Python fundamentals",
    focus:
      "asyncio event loop, coroutines, common blocking-call traps, sync code in async endpoints.",
  },
  {
    title: "FastAPI routing and DI",
    focus:
      "Dependencies, sub-dependencies, lifecycle events, request scoping, background tasks.",
  },
  {
    title: "Validation and schemas",
    focus:
      "Pydantic v2 models, custom validators, response models, error contracts.",
  },
  {
    title: "Persistence",
    focus:
      "SQLAlchemy 2.0 async session, transaction boundaries, migration strategy with Alembic.",
  },
  {
    title: "Production concerns",
    focus:
      "Uvicorn/Gunicorn worker model, structured logging, tracing, packaging, performance tuning.",
  },
];

const GO_BACKEND_SUBAREAS: SubArea[] = [
  {
    title: "Concurrency primitives",
    focus:
      "Goroutines, channels, select, sync.WaitGroup vs errgroup, common deadlock and leak patterns.",
  },
  {
    title: "Memory and performance",
    focus:
      "Escape analysis, allocations vs stack, profiling with pprof, GC tuning, slice/map gotchas.",
  },
  {
    title: "API design in Go",
    focus:
      "net/http patterns, idiomatic error handling, context propagation, middleware composition.",
  },
  {
    title: "Persistence and integration",
    focus:
      "database/sql + sqlx vs ORMs, transaction patterns, gRPC vs REST, generated clients.",
  },
  {
    title: "Production concerns",
    focus:
      "Graceful shutdown, structured logging, observability, container packaging, zero-downtime deploys.",
  },
];

const DOTNET_SUBAREAS: SubArea[] = [
  {
    title: "C# language and CLR",
    focus:
      "Value vs reference types, async/await state machine, span/memory, GC generations.",
  },
  {
    title: "ASP.NET Core",
    focus:
      "Dependency injection, middleware pipeline, minimal APIs vs MVC, model binding and validation.",
  },
  {
    title: "Persistence with EF Core",
    focus:
      "Change tracking, lazy vs eager loading, N+1, migrations, performance tuning.",
  },
  {
    title: "Concurrency",
    focus:
      "Tasks, Parallel, threadpool exhaustion, sync over async traps, IAsyncEnumerable.",
  },
  {
    title: "Testing and operations",
    focus:
      "xUnit, integration tests with WebApplicationFactory, structured logging, OpenTelemetry, deployment.",
  },
];

const FULLSTACK_SUBAREAS: SubArea[] = [
  {
    title: "End-to-end data flow",
    focus:
      "Where state lives across server/client, derived data, when to push to URL vs body, cache layers.",
  },
  {
    title: "Auth across the stack",
    focus:
      "Session vs token, server vs client validation, RBAC, secure cookies, common XSS/CSRF pitfalls.",
  },
  {
    title: "API and contract design",
    focus:
      "REST vs RPC vs server actions, schema sharing, versioning, error contracts, idempotency.",
  },
  {
    title: "Performance",
    focus:
      "Server vs client work, hydration cost, payload sizes, caching strategy, edge vs node trade-offs.",
  },
  {
    title: "Reliability and observability",
    focus:
      "Logging across server/client, tracing requests end-to-end, error monitoring, deployment topology.",
  },
];

const MOBILE_SUBAREAS: SubArea[] = [
  {
    title: "Architecture",
    focus:
      "MVVM/MVI/Redux variants, navigation patterns, screen-to-business-logic boundaries.",
  },
  {
    title: "State and lifecycle",
    focus:
      "Process death, configuration changes, view lifecycle, persisting and restoring state.",
  },
  {
    title: "Async and concurrency",
    focus:
      "Coroutines/async-await, structured concurrency, cancellation, threading and main-thread pitfalls.",
  },
  {
    title: "Performance",
    focus:
      "Render passes, list virtualization, image loading, jank profiling, memory pressure.",
  },
  {
    title: "Production concerns",
    focus:
      "Offline support, push notifications, crash reporting, release cycles, A/B testing.",
  },
];

const REACT_NATIVE_SUBAREAS: SubArea[] = [
  {
    title: "Architecture and bridge",
    focus:
      "Old bridge vs new architecture (TurboModules, Fabric), JSI, threading model.",
  },
  {
    title: "Navigation and state",
    focus:
      "React Navigation patterns, deep links, persisted state, server state with React Query.",
  },
  {
    title: "Native interop",
    focus:
      "Writing native modules, expo prebuild vs bare workflow, when to drop to native.",
  },
  {
    title: "Performance",
    focus:
      "List virtualization, re-render cost, animations on UI thread, image and asset strategy.",
  },
  {
    title: "Release and OTA updates",
    focus:
      "EAS Build/Submit, Code Push / EAS Update, staged rollouts, crash reporting.",
  },
];

const FLUTTER_SUBAREAS: SubArea[] = [
  {
    title: "Widgets and rendering",
    focus:
      "Stateless vs stateful, the three trees (widget/element/render), keys, build cost.",
  },
  {
    title: "State management",
    focus:
      "Provider/Riverpod/Bloc trade-offs, ephemeral vs app state, async state with FutureBuilder/StreamBuilder.",
  },
  {
    title: "Async and isolates",
    focus:
      "Future/Stream, async generators, isolates for CPU-bound work, error propagation.",
  },
  {
    title: "Performance",
    focus:
      "Rebuild scope, const constructors, list virtualization, image and asset caching, profiling tools.",
  },
  {
    title: "Production concerns",
    focus:
      "Platform channels, native interop, app size, deferred components, release pipelines.",
  },
];

const DEVOPS_SUBAREAS: SubArea[] = [
  {
    title: "Containers",
    focus:
      "Image layering, multi-stage builds, image size optimisation, runtime security defaults.",
  },
  {
    title: "Orchestration",
    focus:
      "Kubernetes core objects, scheduling, scaling, pod disruption budgets, networking.",
  },
  {
    title: "CI/CD",
    focus:
      "Pipeline design, artifact promotion, environment parity, secret management, rollback strategy.",
  },
  {
    title: "Observability",
    focus:
      "Metrics, structured logs, distributed tracing, SLO/SLI design, alert fatigue.",
  },
  {
    title: "Reliability",
    focus:
      "Blue/green vs canary, feature flags, chaos testing, capacity planning, incident response.",
  },
];

const KUBERNETES_SUBAREAS: SubArea[] = [
  {
    title: "Core objects",
    focus:
      "Pods, Deployments, StatefulSets, DaemonSets, Jobs/CronJobs — when to reach for each.",
  },
  {
    title: "Networking",
    focus:
      "Services, Ingress, NetworkPolicies, service mesh basics, DNS and discovery.",
  },
  {
    title: "Scheduling and scaling",
    focus:
      "Resource requests/limits, HPA/VPA, taints/tolerations, affinity, pod disruption budgets.",
  },
  {
    title: "Stateful workloads",
    focus:
      "PV/PVC, StorageClass, StatefulSet semantics, backup and restore patterns.",
  },
  {
    title: "Security and governance",
    focus:
      "RBAC, ServiceAccounts, secret management, admission controllers, multi-tenant isolation.",
  },
];

const AWS_CLOUD_SUBAREAS: SubArea[] = [
  {
    title: "Compute model selection",
    focus:
      "EC2 vs ECS/EKS vs Lambda, cold-start trade-offs, when each is wrong.",
  },
  {
    title: "Networking",
    focus:
      "VPC design, subnets, security groups vs NACLs, transit gateway, private endpoints.",
  },
  {
    title: "Storage and data",
    focus:
      "S3 patterns, RDS vs DynamoDB, when each fits, backup/DR, data tiering.",
  },
  {
    title: "Identity and security",
    focus:
      "IAM least-privilege, roles vs users, KMS, secrets management, audit logging.",
  },
  {
    title: "Operations",
    focus:
      "CloudWatch, X-Ray, IaC (Terraform/CDK), cost optimisation, multi-AZ vs multi-region.",
  },
];

const CI_CD_SUBAREAS: SubArea[] = [
  {
    title: "Pipeline design",
    focus:
      "Stages, parallelism, fan-in/fan-out, caching, build matrix strategies.",
  },
  {
    title: "Test automation",
    focus:
      "Test pyramid, flaky-test handling, deterministic environments, contract tests.",
  },
  {
    title: "Artifact and release management",
    focus:
      "Versioning, artifact registries, promotion across envs, rollback strategy.",
  },
  {
    title: "Secrets and supply chain",
    focus:
      "Secret injection, OIDC to cloud, dependency scanning, SBOM, signed builds.",
  },
  {
    title: "Deployment patterns",
    focus:
      "Blue/green, canary, feature flags, progressive delivery, observability on rollout.",
  },
];

const DATA_SUBAREAS: SubArea[] = [
  {
    title: "Schema and modelling",
    focus:
      "OLTP vs OLAP, normalization vs denormalization, dimensional modelling, late vs eager binding.",
  },
  {
    title: "Pipelines",
    focus:
      "Batch vs streaming, idempotency, exactly-once vs at-least-once, backfills, late data.",
  },
  {
    title: "Storage",
    focus:
      "Row vs columnar, partitioning, file formats (Parquet/ORC), data lake vs warehouse.",
  },
  {
    title: "Quality and governance",
    focus:
      "Data contracts, schema evolution, monitoring freshness/volume/distribution, lineage.",
  },
  {
    title: "Operations",
    focus:
      "Cost control, query performance, orchestration tools (Airflow/Dagster), incident response.",
  },
];

const SQL_DATABASES_SUBAREAS: SubArea[] = [
  {
    title: "Query design",
    focus:
      "Joins vs subqueries, window functions, set operations, common antipatterns.",
  },
  {
    title: "Indexing",
    focus:
      "B-tree vs hash vs GIN, covering indexes, when indexes hurt, EXPLAIN reading.",
  },
  {
    title: "Transactions and isolation",
    focus:
      "ACID, isolation levels, common anomalies, deadlocks, optimistic vs pessimistic locking.",
  },
  {
    title: "Schema evolution",
    focus:
      "Migrations on large tables, online DDL, NOT NULL backfills, zero-downtime patterns.",
  },
  {
    title: "Operations",
    focus:
      "Replication topologies, backup/restore, point-in-time recovery, performance monitoring.",
  },
];

const DATA_ENGINEERING_SUBAREAS: SubArea[] = [
  {
    title: "Ingestion",
    focus:
      "CDC, batch loaders, streaming sources (Kafka), schema enforcement at the boundary.",
  },
  {
    title: "Transformation",
    focus:
      "ELT vs ETL, dbt-style modelling, idempotent transformations, slowly-changing dimensions.",
  },
  {
    title: "Storage and serving",
    focus:
      "Warehouse vs lakehouse, partitioning, clustering, materialised views, query cost.",
  },
  {
    title: "Reliability",
    focus:
      "Idempotency, replays, late data, schema evolution, data quality alerts.",
  },
  {
    title: "Observability and lineage",
    focus:
      "Freshness/volume monitoring, column-level lineage, alerting strategy.",
  },
];

const MACHINE_LEARNING_SUBAREAS: SubArea[] = [
  {
    title: "Problem framing",
    focus:
      "Supervised vs unsupervised, classification vs regression, when ML is the wrong tool.",
  },
  {
    title: "Feature engineering and data",
    focus:
      "Leakage, train/val/test splits, class imbalance, categorical encoding, time-aware splits.",
  },
  {
    title: "Modelling",
    focus:
      "Bias-variance, regularization, cross-validation, common model families, baselines first.",
  },
  {
    title: "Evaluation",
    focus:
      "Right metric for the problem, calibration, A/B testing pitfalls, fairness checks.",
  },
  {
    title: "Productionising",
    focus:
      "Training/serving skew, monitoring, retraining cadence, feature stores, MLOps pipelines.",
  },
];

// ───────────────────────────────────────────────────────────────────────────
// Non-technical category outlines
// ───────────────────────────────────────────────────────────────────────────
//
// HR has a real behavioural outline — it is a live category used both
// standalone and as the first stage of the sequential pipeline. LIVE_CODING
// still ships a single placeholder subarea: a coding session is driven by the
// assigned problem, not a voice outline, so the agent never reads it.

const LIVE_CODING_SUBAREAS: SubArea[] = [
  {
    title: "Live coding (placeholder)",
    focus:
      "Live-coding content is not authored yet. Hold the conversation open while the candidate works through a problem, but do not improvise structured probes.",
  },
];

// Behavioural themes for an HR / culture-fit interview. Ordered so the
// conversation opens on collaboration and closes on motivation/growth.
// The agent should ask for a SPECIFIC past situation per theme and walk
// it through the STAR shape (see the `interview_persona` dynamic var).
const HR_SUBAREAS: SubArea[] = [
  {
    title: "Collaboration & teamwork",
    focus:
      "How the candidate works with others — cross-functional partners, code review, giving and receiving feedback, building trust on a team.",
  },
  {
    title: "Ownership & impact",
    focus:
      "A project the candidate drove end-to-end: what they personally owned, the decisions they made, and the measurable outcome.",
  },
  {
    title: "Conflict & disagreement",
    focus:
      "A real disagreement with a colleague or manager — how they raised it, listened to the other side, and worked toward resolution.",
  },
  {
    title: "Ambiguity & setbacks",
    focus:
      "A time the candidate faced an unclear problem or an outright failure — how they made progress without full information and what they learned.",
  },
  {
    title: "Motivation & growth",
    focus:
      "What drives the candidate, why they are exploring this kind of role, and how they actively develop their skills and self-awareness.",
  },
];

const AI_USAGE_SUBAREAS: SubArea[] = [
  {
    title: "Problem framing",
    focus:
      "Clarify the goal, constraints, audience, expected output format, and success criteria before asking a model to help.",
  },
  {
    title: "Context packing",
    focus:
      "Provide enough domain, code, data, and failure context for a model to reason accurately without overloading it.",
  },
  {
    title: "Iteration and validation",
    focus:
      "Ask targeted follow-ups, test model output, identify hallucinations, and turn suggestions into verifiable engineering work.",
  },
];

const ENGLISH_PROFICIENCY_SUBAREAS: SubArea[] = [
  {
    title: "Technical comprehension",
    focus:
      "Understand the intent of engineering questions and identify the precise concept being tested.",
  },
  {
    title: "Structured explanation",
    focus:
      "Explain technical decisions in clear English with correct sequencing, cause-effect language, and trade-off vocabulary.",
  },
  {
    title: "Workplace communication",
    focus:
      "Use professional phrasing for collaboration, ambiguity, disagreement, and clarification in an engineering setting.",
  },
];

const ARCHITECTURE_SUBAREAS: SubArea[] = [
  {
    title: "Domain modeling",
    focus:
      "Bounded contexts, aggregates, ubiquitous language, when to split a service vs keep it together.",
  },
  {
    title: "Synchronous vs event-driven communication",
    focus:
      "REST/gRPC vs message queues vs event streams, when to choose each, idempotency and exactly-once semantics.",
  },
  {
    title: "Consistency and data partitioning",
    focus:
      "CAP, strong vs eventual consistency, sharding strategies, multi-region replication, the saga pattern.",
  },
  {
    title: "Scalability",
    focus:
      "Horizontal scaling, caching layers (CDN, Redis, application), read replicas, backpressure.",
  },
  {
    title: "Operational concerns",
    focus:
      "Deployment strategies (blue/green, canary), feature flags, configuration, secrets, observability and incident response.",
  },
];

// ───────────────────────────────────────────────────────────────────────────
// Lookup tables
// ───────────────────────────────────────────────────────────────────────────

/**
 * The "I picked X specifically" outline. Anything not listed here falls back
 * to its discipline outline below — that's how every specialization gets a
 * sensible plan even before we hand-author one.
 */
const SUBAREAS_BY_SPECIALIZATION: Partial<Record<Specialization, SubArea[]>> = {
  REACT: REACT_SUBAREAS,
  NEXTJS: NEXTJS_SUBAREAS,
  VUE: VUE_SUBAREAS,
  ANGULAR: ANGULAR_SUBAREAS,
  JAVASCRIPT: JAVASCRIPT_SUBAREAS,
  TYPESCRIPT: TYPESCRIPT_SUBAREAS,
  NODEJS: NODEJS_SUBAREAS,
  JAVA_SPRING: JAVA_SPRING_SUBAREAS,
  PYTHON_DJANGO: PYTHON_DJANGO_SUBAREAS,
  PYTHON_FASTAPI: PYTHON_FASTAPI_SUBAREAS,
  GO_BACKEND: GO_BACKEND_SUBAREAS,
  DOTNET: DOTNET_SUBAREAS,
  REACT_NATIVE: REACT_NATIVE_SUBAREAS,
  FLUTTER: FLUTTER_SUBAREAS,
  KUBERNETES: KUBERNETES_SUBAREAS,
  AWS_CLOUD: AWS_CLOUD_SUBAREAS,
  CI_CD: CI_CD_SUBAREAS,
  SQL_DATABASES: SQL_DATABASES_SUBAREAS,
  DATA_ENGINEERING: DATA_ENGINEERING_SUBAREAS,
  MACHINE_LEARNING: MACHINE_LEARNING_SUBAREAS,
};

/** Fallback for any specialization without a hand-authored outline. */
const SUBAREAS_BY_DISCIPLINE: Record<Discipline, SubArea[]> = {
  FRONTEND: FRONTEND_SUBAREAS,
  BACKEND: BACKEND_SUBAREAS,
  FULLSTACK: FULLSTACK_SUBAREAS,
  MOBILE: MOBILE_SUBAREAS,
  DEVOPS: DEVOPS_SUBAREAS,
  DATA: DATA_SUBAREAS,
  SYSTEM_DESIGN: ARCHITECTURE_SUBAREAS,
};

/**
 * Per-difficulty knobs. We don't change WHICH subareas are covered — the
 * topic outline stays the same — we change HOW DEEPLY the agent probes.
 */
const DIFFICULTY_KNOBS: Record<
  InterviewDifficulty,
  { subareasCovered: number; maxFollowupsPerSubarea: number }
> = {
  // Intern: definitions only, fewest subareas, no follow-ups beyond a hint.
  INTERN: { subareasCovered: 3, maxFollowupsPerSubarea: 1 },
  // Junior: surface-level pass through 3 subareas, low followups.
  JUNIOR: { subareasCovered: 3, maxFollowupsPerSubarea: 1 },
  // Mid: full breadth, moderate depth.
  MID: { subareasCovered: 5, maxFollowupsPerSubarea: 2 },
  // Senior: full breadth, deeper followups including tradeoffs.
  SENIOR: { subareasCovered: 5, maxFollowupsPerSubarea: 3 },
  // Staff: full breadth, deepest architecture follow-ups.
  STAFF: { subareasCovered: 5, maxFollowupsPerSubarea: 4 },
};

/**
 * Returns the deterministic interview plan for a (category, discipline,
 * specialization, difficulty) tuple. Resolution order:
 *   1. Non-TECHNICAL category → its own outline (HR, LIVE_CODING,
 *      architecture).
 *   2. TECHNICAL: specialization-specific outline (e.g. REACT → REACT_SUBAREAS)
 *   3. TECHNICAL: discipline outline (e.g. FRONTEND → FRONTEND_SUBAREAS)
 *   4. TECHNICAL: Backend / Intermediate fallback when both are missing
 *
 * The UI never lets a candidate start without picking the bits it needs, but
 * the dynamic-variables builder is defensive on null inputs.
 */
export function getInterviewPlan(
  category: InterviewCategory | null | undefined,
  discipline: Discipline | null | undefined,
  specialization: Specialization | null | undefined,
  difficulty: InterviewDifficulty | null | undefined,
): InterviewPlan {
  const resolvedDifficulty: InterviewDifficulty = difficulty ?? "MID";
  const knobs = DIFFICULTY_KNOBS[resolvedDifficulty];

  // Non-technical categories use their own placeholder outlines and ignore
  // the discipline/specialization (which are null on those rows anyway).
  if (category === "LIVE_CODING") {
    return {
      subareas: LIVE_CODING_SUBAREAS,
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }
  if (category === "HR") {
    return {
      // Same difficulty knob as the technical path — cover fewer
      // themes at junior levels, the full set at MID+.
      subareas: HR_SUBAREAS.slice(0, knobs.subareasCovered),
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }
  if (category === "AI_USAGE") {
    return {
      subareas: AI_USAGE_SUBAREAS,
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }
  if (category === "ENGLISH_PROFICIENCY") {
    return {
      subareas: ENGLISH_PROFICIENCY_SUBAREAS,
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }
  if (category === "SYSTEM_DESIGN") {
    return {
      subareas: ARCHITECTURE_SUBAREAS,
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }

  // TECHNICAL (or undefined for legacy callers).
  const subareas =
    (specialization && SUBAREAS_BY_SPECIALIZATION[specialization]) ??
    (discipline && SUBAREAS_BY_DISCIPLINE[discipline]) ??
    BACKEND_SUBAREAS;

  return {
    subareas: subareas.slice(0, knobs.subareasCovered),
    maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
  };
}

/**
 * Builds a deterministic JD-first plan when the backend did not persist a
 * Gemini-generated plan. This is intentionally simple and keyword-driven: it
 * prevents a recruiter/candidate supplied JD from being ignored just because
 * the user skipped advanced track selection or plan generation failed.
 */
export function getJobDescriptionFallbackPlan(
  category: InterviewCategory | null | undefined,
  jobDescription: string | null | undefined,
  difficulty: InterviewDifficulty | null | undefined,
): InterviewPlan | null {
  const jd = jobDescription?.trim();
  if (!jd) return null;

  const normalized = jd.toLowerCase();
  const resolvedDifficulty: InterviewDifficulty = difficulty ?? "MID";
  const knobs = DIFFICULTY_KNOBS[resolvedDifficulty];

  if (category === "HR") {
    return {
      subareas: [
        {
          title: "Role motivation",
          focus: `Probe why the candidate wants this specific role and ask them to connect their answer directly to the JD: "${jd.slice(0, 220)}".`,
        },
        {
          title: "Relevant ownership story",
          focus:
            "Ask for a concrete past example that best matches the responsibilities or environment described in the JD.",
        },
        {
          title: "Collaboration fit",
          focus:
            "Probe collaboration, ambiguity, and communication using the JD's team and delivery expectations as the context.",
        },
      ].slice(0, knobs.subareasCovered),
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }

  const keywordPlans: Array<{ pattern: RegExp; subareas: SubArea[] }> = [
    { pattern: /\breact\b/, subareas: REACT_SUBAREAS },
    { pattern: /\bnext(\.js|js)?\b/, subareas: NEXTJS_SUBAREAS },
    { pattern: /\bvue\b/, subareas: VUE_SUBAREAS },
    { pattern: /\bangular\b/, subareas: ANGULAR_SUBAREAS },
    { pattern: /\btypescript\b|\bts\b/, subareas: TYPESCRIPT_SUBAREAS },
    { pattern: /\bjavascript\b|\bjs\b/, subareas: JAVASCRIPT_SUBAREAS },
    {
      pattern: /\bnode(\.js|js)?\b|\bnest(js)?\b|\bexpress\b/,
      subareas: NODEJS_SUBAREAS,
    },
    { pattern: /\bjava\b|\bspring\b/, subareas: JAVA_SPRING_SUBAREAS },
    { pattern: /\bdjango\b/, subareas: PYTHON_DJANGO_SUBAREAS },
    { pattern: /\bfastapi\b/, subareas: PYTHON_FASTAPI_SUBAREAS },
    { pattern: /\bgolang\b|\bgo\b/, subareas: GO_BACKEND_SUBAREAS },
    { pattern: /\b\.net\b|\bdotnet\b|\bc#\b/, subareas: DOTNET_SUBAREAS },
    {
      pattern: /\bsql\b|\bpostgres\b|\bmysql\b|\bdatabase\b/,
      subareas: SQL_DATABASES_SUBAREAS,
    },
    { pattern: /\bkubernetes\b|\bk8s\b/, subareas: KUBERNETES_SUBAREAS },
    { pattern: /\baws\b|\bcloud\b/, subareas: AWS_CLOUD_SUBAREAS },
    {
      pattern: /\bci\/?cd\b|\bdeployment\b|\bpipeline\b/,
      subareas: CI_CD_SUBAREAS,
    },
    {
      pattern: /\bmachine learning\b|\bml\b|\bmodel\b/,
      subareas: MACHINE_LEARNING_SUBAREAS,
    },
    {
      pattern: /\bdata engineering\b|\betl\b|\bwarehouse\b/,
      subareas: DATA_ENGINEERING_SUBAREAS,
    },
  ];

  const matched = keywordPlans.find((entry) => entry.pattern.test(normalized));
  if (matched) {
    return {
      subareas: matched.subareas.slice(0, knobs.subareasCovered),
      maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
    };
  }

  return {
    subareas: [
      {
        title: "JD requirements",
        focus: `Ask the candidate to identify the most important technical requirements in this JD and explain where they have used them: "${jd.slice(0, 260)}".`,
      },
      {
        title: "Relevant project evidence",
        focus:
          "Probe one concrete project or work example that demonstrates the closest match to the JD responsibilities.",
      },
      {
        title: "Role-specific tradeoffs",
        focus:
          "Ask tradeoff questions grounded in the product, stack, or responsibilities described in the JD rather than generic software topics.",
      },
      {
        title: "Missing-skill risk",
        focus:
          "Probe the highest-risk skill gap between the candidate profile and the JD, asking how they would ramp up or mitigate it.",
      },
    ].slice(0, knobs.subareasCovered),
    maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
  };
}

/**
 * Renders the plan as a human/agent-readable numbered outline that we pass
 * to ElevenLabs as the `{{interview_plan}}` dynamic variable.
 */
export function formatPlanForPrompt(plan: InterviewPlan): string {
  return plan.subareas
    .map((s, i) => {
      const lines = [`${i + 1}. ${s.title} — ${s.focus}`];
      if (s.primaryQuestion) {
        lines.push(`   PRIMARY QUESTION: ${s.primaryQuestion}`);
      }
      if (s.evidenceTarget) {
        lines.push(`   EVIDENCE TARGET: ${s.evidenceTarget}`);
      }
      if (s.followUpAngles && s.followUpAngles.length > 0) {
        lines.push(`   FOLLOW-UP ANGLES: ${s.followUpAngles.join(" | ")}`);
      }
      return lines.join("\n");
    })
    .join("\n");
}
