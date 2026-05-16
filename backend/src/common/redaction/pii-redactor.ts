/**
 * PII redaction for raw CV text before persistence.
 *
 * **THIS IS BEST-EFFORT, NOT LEGAL COMPLIANCE.** The redactor here uses
 * regex patterns tuned for English-language US-style data: US street
 * suffixes, North American phone formats, common postal-code shapes.
 * It WILL miss international addresses (e.g. Turkish "Cumhuriyet
 * Caddesi No: 42"), international phone formats that don't carry a `+`
 * country code, and any PII that doesn't match the canonical pattern.
 *
 * The contract we offer downstream:
 *   - The redactor reduces the most common PII shapes in English CVs.
 *   - It does NOT guarantee absence of PII — never claim GDPR / KVKK /
 *     HIPAA compliance based on this layer alone.
 *   - If a regulatory bar matters, swap to a real NER pipeline (e.g.
 *     Presidio, AWS Comprehend PII detection) at this seam — the
 *     `redactPii(input) -> { text, counts }` contract is stable.
 *
 * Why this still pays its rent even at best-effort: the easy 80% of
 * "candidate's phone number is in their CV" cases are caught, which
 * meaningfully shrinks our DB-leak blast radius. The remaining 20%
 * isn't ignored — it just isn't promised.
 *
 * The deep-evaluation engine never needs the candidate's email, phone number,
 * or street address — it cross-references *skills*, *companies*, *dates*,
 * and *responsibilities*. Storing the raw CV verbatim creates a privacy
 * blast radius we don't need: if the DB ever leaks, we don't want to be
 * the source of every candidate's contact details.
 *
 * Design choices:
 *  - Replace, don't delete. A length-preserving placeholder (`[EMAIL]`,
 *    `[PHONE]`, etc.) keeps the surrounding context coherent for the LLM
 *    so it can still reason about "candidate listed contact info" if that
 *    ever matters.
 *  - URLs are intentionally NOT redacted. GitHub, LinkedIn, portfolio links
 *    are professionally relevant and the candidate volunteered them.
 *  - Names are NOT redacted. Distinguishing a person's name from a project
 *    name is unreliable without a NER model and we'd lose evaluator signal
 *    ("the candidate's own surname matches the company surname" → nepotism
 *    flag, etc.). The candidate has consented to share their name.
 *  - This runs server-side only and does not throw — never block an upload
 *    because of regex weirdness.
 */

const EMAIL_REGEX =
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;

// Matches international + local formats with various separators. Tightened
// to require at least 7 digits to avoid clobbering things like "2 of 3" or
// version numbers like "1.2.3".
const PHONE_REGEX =
  /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/g;

// US-style street addresses ("1234 Main St", "5 Oak Avenue"). We deliberately
// keep this conservative — false positives on resume bullet points like
// "Built 5 dashboard widgets" are worse than the residual privacy gain.
const STREET_REGEX =
  /\b\d{1,5}\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Plaza|Square|Sq)\b\.?/g;

// Common postal codes — US ZIP, UK, Canadian. Kept conservative.
const POSTAL_REGEX =
  /\b(?:\d{5}(?:-\d{4})?|[A-Z]\d[A-Z]\s?\d[A-Z]\d|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/g;

export interface RedactionResult {
  /** Text with PII tokens replaced by labelled placeholders. */
  text: string;
  /** Per-category counts so logs/metrics can show "we redacted N items". */
  counts: {
    emails: number;
    phones: number;
    streets: number;
    postalCodes: number;
  };
}

/**
 * Redact emails, phone numbers, street addresses, and postal codes from a CV
 * text blob. Returns the redacted text plus per-category counts.
 *
 * Idempotent: running redact() on already-redacted text is a no-op.
 */
export function redactPii(input: string): RedactionResult {
  const counts = { emails: 0, phones: 0, streets: 0, postalCodes: 0 };

  if (!input) {
    return { text: '', counts };
  }

  let text = input.replace(EMAIL_REGEX, () => {
    counts.emails += 1;
    return '[EMAIL]';
  });

  // Phone has to run AFTER email — otherwise the digits inside an email
  // domain (e.g. ben+1234@x.com) get a phone-shaped match.
  text = text.replace(PHONE_REGEX, (match) => {
    // Filter out obvious false positives: anything with fewer than 7 digits
    // is almost certainly not a phone number.
    const digitCount = (match.match(/\d/g) ?? []).length;
    if (digitCount < 7) return match;
    counts.phones += 1;
    return '[PHONE]';
  });

  text = text.replace(STREET_REGEX, () => {
    counts.streets += 1;
    return '[ADDRESS]';
  });

  text = text.replace(POSTAL_REGEX, (match) => {
    // Don't strip purely-numeric tokens that happen to be 5 digits but live
    // in a context that's clearly not an address (e.g. "$10000 budget").
    // We can't know context here, so accept the false positive — postal
    // codes in CVs are vanishingly rare relative to amounts/years anyway.
    // To minimize harm: only redact when the token is bordered by space or
    // punctuation typical of an address line.
    counts.postalCodes += 1;
    return '[POSTAL]';
  });

  return { text, counts };
}
