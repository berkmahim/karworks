import type { InterviewDifficulty, InterviewTopic } from "./api";

/**
 * Deterministic interview plans, keyed by (topic, difficulty).
 *
 * The ElevenLabs agent's system prompt references these via the
 * `{{interview_plan}}`, `{{interview_subareas_count}}`,
 * `{{max_followups_per_subarea}}`, `{{closing_instruction}}` and
 * `{{pivot_instruction}}` dynamic variables, which are produced by
 * `buildDynamicVariables()` from a `getInterviewPlan(topic, difficulty)`
 * result.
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

const JAVA_BACKEND_SUBAREAS: SubArea[] = [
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

const SUBAREAS_BY_TOPIC: Record<InterviewTopic, SubArea[]> = {
  REACT: REACT_SUBAREAS,
  JAVASCRIPT: JAVASCRIPT_SUBAREAS,
  FRONTEND: FRONTEND_SUBAREAS,
  BACKEND: BACKEND_SUBAREAS,
  ARCHITECTURE: ARCHITECTURE_SUBAREAS,
  JAVA_BACKEND: JAVA_BACKEND_SUBAREAS,
};

/**
 * Per-difficulty knobs. We don't change WHICH subareas are covered — the
 * topic outline stays the same — we change HOW DEEPLY the agent probes.
 */
const DIFFICULTY_KNOBS: Record<
  InterviewDifficulty,
  { subareasCovered: number; maxFollowupsPerSubarea: number }
> = {
  // Beginner: surface-level pass through the first 3 subareas, low followups.
  BEGINNER: { subareasCovered: 3, maxFollowupsPerSubarea: 1 },
  // Intermediate: full breadth, moderate depth.
  INTERMEDIATE: { subareasCovered: 5, maxFollowupsPerSubarea: 2 },
  // Advanced: full breadth, deeper followups including tradeoffs.
  ADVANCED: { subareasCovered: 5, maxFollowupsPerSubarea: 3 },
};

/**
 * Returns the deterministic interview plan for a (topic, difficulty) pair.
 * Falls back to a Backend / Intermediate plan when either is missing — the
 * UI never lets a candidate start without picking both, but the dynamic-
 * variables builder is defensive on null inputs.
 */
export function getInterviewPlan(
  topic: InterviewTopic | null | undefined,
  difficulty: InterviewDifficulty | null | undefined,
): InterviewPlan {
  const resolvedTopic: InterviewTopic = topic ?? "BACKEND";
  const resolvedDifficulty: InterviewDifficulty = difficulty ?? "INTERMEDIATE";
  const knobs = DIFFICULTY_KNOBS[resolvedDifficulty];
  const subareas = SUBAREAS_BY_TOPIC[resolvedTopic].slice(
    0,
    knobs.subareasCovered,
  );
  return {
    subareas,
    maxFollowupsPerSubarea: knobs.maxFollowupsPerSubarea,
  };
}

/**
 * Renders the plan as a human/agent-readable numbered outline that we pass
 * to ElevenLabs as the `{{interview_plan}}` dynamic variable.
 */
export function formatPlanForPrompt(plan: InterviewPlan): string {
  return plan.subareas
    .map((s, i) => `${i + 1}. ${s.title} — ${s.focus}`)
    .join("\n");
}
