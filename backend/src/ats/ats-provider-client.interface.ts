import { AtsProvider } from '@prisma/client';

/**
 * The contract every ATS provider adapter implements. The sync engine
 * (`AtsSyncService`) selects an adapter by provider, hands it the decrypted
 * credentials, and calls these methods — it never talks to a provider's HTTP
 * API directly. Adding a real provider later means implementing this interface
 * in place of the current NOT_IMPLEMENTED adapter; nothing else changes.
 */

/** Decrypted credentials + context handed to an adapter at construction. */
export interface AtsAdapterContext {
  /** Raw decrypted credential blob (provider decides the shape — usually JSON). */
  readonly credentials: string;
  /** External ATS workspace/account id, if the integration recorded one. */
  readonly externalTenantId: string | null;
}

/** The candidate snapshot pushed to an ATS as a structured payload. */
export interface AtsCandidatePayload {
  readonly sequentialInterviewId: string;
  readonly candidateEmail: string;
  readonly jobTitle: string | null;
  /** Blended interview score (0-100) when available, else null. */
  readonly overallScore: number | null;
  /** Flow lifecycle status (IN_PROGRESS | COMPLETED | ABANDONED). */
  readonly flowStatus: string;
  readonly completedAt: Date | null;
}

/** Outcome of a credential/connectivity check. */
export interface AtsConnectionResult {
  readonly ok: boolean;
  readonly message: string;
}

/** Outcome of pushing a candidate to the provider. */
export interface AtsPushResult {
  readonly ok: boolean;
  /** Provider-side id of the created/updated record, when applicable. */
  readonly externalId: string | null;
  readonly message: string;
}

export interface AtsProviderClient {
  /** Which provider this adapter speaks for. */
  readonly provider: AtsProvider;
  /** Validate the stored credentials against the provider. */
  testConnection(): Promise<AtsConnectionResult>;
  /** Push (create/update) a candidate record in the provider's ATS. */
  pushCandidate(payload: AtsCandidatePayload): Promise<AtsPushResult>;
}
