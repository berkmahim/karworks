/**
 * Per-language terminology policy used by the live agent.
 *
 * **The problem this solves**: a voice agent told to "speak ONLY in
 * Turkish" will translate technical jargon literally — "dependency
 * injection" becomes "bağımlılık enjeksiyonu", a phrase no working
 * Turkish engineer says out loud. The interview ends up sounding like a
 * textbook, not a conversation.
 *
 * **The fix**: tell the agent that *sentence structure* stays in the
 * target language but *technical jargon* used naturally in English by
 * engineers in that market stays in English.
 *
 * **Why a per-language function (not one universal block)**: the right
 * jargon list differs by language. Turkish engineers say "race
 * condition", "middleware", "dependency injection" in English; Japanese
 * engineers already code-switch via katakana for many of these; Mandarin
 * has its own conventions. Calibrating per language with concrete
 * examples in that language is the difference between the agent reliably
 * keeping English jargon and forgetting on the third turn.
 *
 * **Initial coverage**: Turkish only — that's the language the bug was
 * reported against. Other languages get a generic policy that encodes
 * the same principle without language-specific examples; we'll
 * calibrate each one with native-speaker engineers as we ship them.
 */

const TURKISH_POLICY = `Senior engineers in Turkey routinely use English technical terms in their everyday speech. Translating those terms literally produces unnatural, textbook-sounding interviews that nobody talks like in real life. So:

When a technical term is the standard form used by working Turkish-speaking software engineers, KEEP IT IN ENGLISH inside an otherwise-Turkish sentence. Pronounce these English terms in their normal English form — do NOT phonetically transliterate them.

Keep in English (apply the same principle to anything similar):
  - Framework / library / language names: React, Spring Boot, TypeScript, Kubernetes, PostgreSQL, MongoDB, Kafka, Redis, Next.js, NestJS
  - Protocol / spec names: REST, gRPC, GraphQL, OAuth, JWT, WebSocket, HTTP, TLS
  - Pattern / concept names: dependency injection, middleware, async/await, race condition, deadlock, garbage collection, containerization, rate limiting, microservice, monolith, sharding, eventual consistency, idempotency, observability, hot reload, event loop, hydration, SSR, CSR, type safety, code splitting, tree shaking, memoization, debouncing, throttling
  - Workflow / process terms: pull request, code review, deployment, rollback, hotfix, CI/CD, refactoring, sprint, backlog, on-call, post-mortem, feature flag

Translate normally (use the natural Turkish word):
  - Everyday vocabulary and generic verbs (açıkla, örnek ver, devam edelim, geçelim)
  - Basic computer concepts that have a universal natural Turkish form: fonksiyon, değişken, hata, veritabanı, sınıf, nesne, döngü, dizi
  - Anything where the English term would sound MORE foreign than the localised one to a working engineer

When in doubt: prefer the English term. An interview that sounds lightly code-switched matches how Turkish engineers actually speak; an interview full of literal translations sounds like a textbook.

Examples for calibration:
  WRONG: "Bağımlılık enjeksiyonu hakkında ne biliyorsun?"
  RIGHT: "Dependency injection hakkında ne biliyorsun?"

  WRONG: "Mikro hizmet mimarisinde yarış koşulu nasıl önlenir?"
  RIGHT: "Microservice mimarisinde race condition'ı nasıl önlersin?"

  WRONG: "Olayların döngüsünü açıklar mısın?"
  RIGHT: "Event loop'u açıklar mısın?"

  WRONG: "Konteynerleştirme stratejisi nedir?"
  RIGHT: "Containerization stratejisi nedir?"

  But also (everyday word — translate normally):
  RIGHT: "Bu fonksiyon nasıl çalışıyor?"
  RIGHT: "Hata mesajı ne diyor?"
  RIGHT: "Veritabanı şeması nasıl?"`;

const GENERIC_NON_ENGLISH_POLICY = `Senior engineers in non-English-speaking markets often use English technical terms in their everyday speech because those terms have no natural localised equivalent. Translating them literally produces unnatural, textbook-sounding interviews.

When a technical term (framework name, protocol name, design pattern, concept like "dependency injection" / "middleware" / "race condition" / "rate limiting" / "containerization" / "async/await") is the standard form used by engineers who speak the selected interview language, KEEP IT IN ENGLISH inside an otherwise-local-language sentence. Pronounce English terms in their normal English form — do NOT phonetically transliterate them.

Translate everyday vocabulary, generic verbs, and basic computer concepts (function, variable, error, database, class, object, loop) using the natural word in the selected interview language.

When in doubt, prefer the English term. An interview that sounds lightly code-switched matches how engineers actually speak; an interview full of literal translations sounds like a textbook.`;

const ENGLISH_POLICY = `The interview is in English — no special terminology rules apply. Use natural technical English throughout.`;

/**
 * Returns the terminology-policy block to inject as
 * `{{language_terminology_policy}}` in the agent prompt.
 *
 * Resolution:
 *   - "English" (or empty/null): the no-op English policy.
 *   - "Turkish": the calibrated Turkish policy with concrete examples.
 *   - Anything else: the generic non-English policy with the language
 *     name interpolated. Add new language-specific blocks here as we
 *     calibrate them with native-speaker engineers.
 *
 * Matching is case-insensitive on the trimmed input so legacy profile
 * values (e.g. "turkish" vs "Turkish") all resolve correctly.
 */
export function terminologyPolicyFor(
  language: string | null | undefined,
): string {
  const lang = (language ?? "").trim();
  const norm = lang.toLowerCase();

  if (norm === "" || norm === "english") {
    return ENGLISH_POLICY;
  }
  if (norm === "turkish") {
    return TURKISH_POLICY;
  }
  return GENERIC_NON_ENGLISH_POLICY;
}
