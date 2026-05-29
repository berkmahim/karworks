import { AtsProvider } from '@prisma/client';
import { Logger } from '@nestjs/common';
import {
  AtsAdapterContext,
  AtsCandidatePayload,
  AtsConnectionResult,
  AtsProviderClient,
  AtsPushResult,
} from '../ats-provider-client.interface';

/** Greenhouse Harvest API base. All endpoints are versioned under `/v1`. */
const HARVEST_BASE_URL = 'https://harvest.greenhouse.io/v1';

/**
 * Shape of the credential blob a recruiter stores for Greenhouse. We accept
 * either a JSON object (`{ apiKey, onBehalfOf }`) or, for convenience, a bare
 * Harvest API key string. `onBehalfOf` is the numeric Greenhouse user id that
 * candidate-creating calls must be attributed to (Harvest enforces this via the
 * `On-Behalf-Of` header); it falls back to the integration's recorded
 * `externalTenantId` when only a bare key is stored.
 */
interface GreenhouseCredentials {
  readonly apiKey: string;
  readonly onBehalfOf: string | null;
}

/** Minimal view of the Greenhouse candidate-create response we rely on. */
interface GreenhouseCandidateResponse {
  readonly id?: number;
}

/**
 * Live Greenhouse Harvest API client.
 *
 * - `testConnection()` validates the API key with a cheap authenticated read
 *   (`GET /v1/users?per_page=1`).
 * - `pushCandidate()` creates a candidate (`POST /v1/candidates`) attributed to
 *   the configured Greenhouse user, then best-effort attaches a note carrying
 *   the Karworks interview summary.
 *
 * Auth is HTTP Basic with the API key as the username and an empty password
 * (`base64("<apiKey>:")`), per the Harvest spec. Network/HTTP failures are
 * caught and surfaced as honest `{ ok: false }` results — they never throw out
 * of the engine.
 */
export class GreenhouseAdapter implements AtsProviderClient {
  readonly provider = AtsProvider.GREENHOUSE;

  private readonly logger = new Logger(GreenhouseAdapter.name);
  private readonly credentials: GreenhouseCredentials;

  constructor(private readonly ctx: AtsAdapterContext) {
    this.credentials = this.parseCredentials(
      ctx.credentials,
      ctx.externalTenantId,
    );
  }

  async testConnection(): Promise<AtsConnectionResult> {
    if (!this.credentials.apiKey) {
      return {
        ok: false,
        message: 'No Greenhouse API key is configured.',
      };
    }

    try {
      const res = await fetch(`${HARVEST_BASE_URL}/users?per_page=1`, {
        method: 'GET',
        headers: this.baseHeaders(),
      });

      if (res.ok) {
        return {
          ok: true,
          message: 'Connected to Greenhouse — the API key is valid.',
        };
      }

      if (res.status === 401) {
        return {
          ok: false,
          message: 'Greenhouse rejected the API key (401 Unauthorized).',
        };
      }

      return {
        ok: false,
        message: `Greenhouse returned an unexpected status (${res.status}).`,
      };
    } catch (error) {
      this.logger.error(
        `Greenhouse testConnection failed: ${this.describeError(error)}`,
      );
      return {
        ok: false,
        message: `Could not reach Greenhouse: ${this.describeError(error)}`,
      };
    }
  }

  async pushCandidate(payload: AtsCandidatePayload): Promise<AtsPushResult> {
    if (!this.credentials.apiKey) {
      return {
        ok: false,
        externalId: null,
        message: 'No Greenhouse API key is configured.',
      };
    }

    if (!this.credentials.onBehalfOf) {
      return {
        ok: false,
        externalId: null,
        message:
          'Greenhouse requires an On-Behalf-Of user id to create candidates. ' +
          'Store credentials as {"apiKey":"…","onBehalfOf":"<greenhouse user id>"}.',
      };
    }

    const { firstName, lastName } = this.deriveName(payload.candidateEmail);

    try {
      const res = await fetch(`${HARVEST_BASE_URL}/candidates`, {
        method: 'POST',
        headers: {
          ...this.baseHeaders(),
          'On-Behalf-Of': this.credentials.onBehalfOf,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email_addresses: [
            { value: payload.candidateEmail, type: 'personal' },
          ],
        }),
      });

      if (!res.ok) {
        const detail = await this.safeReadBody(res);
        return {
          ok: false,
          externalId: null,
          message:
            res.status === 401
              ? 'Greenhouse rejected the API key (401 Unauthorized).'
              : `Greenhouse candidate create failed (${res.status})${detail}`,
        };
      }

      const body = (await this.safeJson(
        res,
      )) as GreenhouseCandidateResponse | null;
      const candidateId = body?.id != null ? String(body.id) : null;

      // Best-effort: attach the Karworks interview summary as a candidate note.
      // A note failure must not fail the push — the candidate already exists.
      if (candidateId) {
        await this.attachSummaryNote(candidateId, payload);
      }

      return {
        ok: true,
        externalId: candidateId,
        message: candidateId
          ? `Candidate created in Greenhouse (id ${candidateId}).`
          : 'Candidate created in Greenhouse.',
      };
    } catch (error) {
      this.logger.error(
        `Greenhouse pushCandidate failed: ${this.describeError(error)}`,
      );
      return {
        ok: false,
        externalId: null,
        message: `Could not reach Greenhouse: ${this.describeError(error)}`,
      };
    }
  }

  /** HTTP Basic header for the Harvest API: base64("<apiKey>:"). */
  private baseHeaders(): Record<string, string> {
    const token = Buffer.from(`${this.credentials.apiKey}:`).toString('base64');
    return { Authorization: `Basic ${token}` };
  }

  /**
   * Posts the interview summary to the candidate's activity feed. Swallows
   * failures (logged) so a note hiccup never masks a successful candidate push.
   */
  private async attachSummaryNote(
    candidateId: string,
    payload: AtsCandidatePayload,
  ): Promise<void> {
    try {
      await fetch(
        `${HARVEST_BASE_URL}/candidates/${candidateId}/activity_feed/notes`,
        {
          method: 'POST',
          headers: {
            ...this.baseHeaders(),
            'On-Behalf-Of': this.credentials.onBehalfOf as string,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user_id: Number(this.credentials.onBehalfOf),
            body: this.buildNoteBody(payload),
            visibility: 'public',
          }),
        },
      );
    } catch (error) {
      this.logger.warn(
        `Greenhouse note attach failed for candidate ${candidateId}: ${this.describeError(error)}`,
      );
    }
  }

  /** Human-readable interview summary stored as a Greenhouse note. */
  private buildNoteBody(payload: AtsCandidatePayload): string {
    const lines = [
      'Karworks interview summary',
      `Flow id: ${payload.sequentialInterviewId}`,
      `Job title: ${payload.jobTitle ?? '—'}`,
      `Overall score: ${payload.overallScore ?? '—'}`,
      `Status: ${payload.flowStatus}`,
      `Completed: ${payload.completedAt ? payload.completedAt.toISOString() : '—'}`,
    ];
    return lines.join('\n');
  }

  /**
   * Greenhouse requires both a first and last name. The candidate payload only
   * carries an email, so we derive a best-effort name from its local part
   * (e.g. `jane.doe@x.com` → "Jane" / "Doe"), falling back to "Candidate".
   */
  private deriveName(email: string): { firstName: string; lastName: string } {
    const localPart = email.split('@')[0] ?? '';
    const tokens = localPart
      .split(/[._+-]+/)
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => token.charAt(0).toUpperCase() + token.slice(1));

    if (tokens.length === 0) {
      return { firstName: 'Candidate', lastName: '(via Karworks)' };
    }
    if (tokens.length === 1) {
      return { firstName: tokens[0], lastName: '(via Karworks)' };
    }
    return { firstName: tokens[0], lastName: tokens.slice(1).join(' ') };
  }

  /**
   * Accepts a JSON credential blob (`{ apiKey, onBehalfOf }`) or a bare API key
   * string. A bare key inherits `onBehalfOf` from the integration's recorded
   * `externalTenantId`, if any.
   */
  private parseCredentials(
    raw: string,
    externalTenantId: string | null,
  ): GreenhouseCredentials {
    const trimmed = raw.trim();

    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as {
          apiKey?: unknown;
          onBehalfOf?: unknown;
        };
        const apiKey =
          typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
        const onBehalfOf = this.coerceId(parsed.onBehalfOf) ?? externalTenantId;
        return { apiKey, onBehalfOf };
      } catch {
        // Malformed JSON — fall through and treat the raw blob as a bare key.
      }
    }

    return { apiKey: trimmed, onBehalfOf: externalTenantId };
  }

  /** Normalizes a string/number id into a trimmed string, or null otherwise. */
  private coerceId(value: unknown): string | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed ? trimmed : null;
    }
    return null;
  }

  private async safeJson(res: Response): Promise<unknown> {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }

  /** Reads a short body snippet for error context; never throws. */
  private async safeReadBody(res: Response): Promise<string> {
    try {
      const text = await res.text();
      return text ? `: ${text.slice(0, 200)}` : '';
    } catch {
      return '';
    }
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
