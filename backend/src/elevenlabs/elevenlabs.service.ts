import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

/** Shape of the ElevenLabs signed URL response. */
interface SignedUrlResponse {
  signed_url: string;
}

/** One message in the ElevenLabs conversation transcript. */
export interface ConversationTranscriptMessage {
  // `string & {}` keeps 'user'/'agent' as autocomplete hints without the union
  // collapsing to plain `string` (and tripping no-redundant-type-constituents).
  role: 'user' | 'agent' | (string & {});
  message: string | null;
  time_in_call_secs?: number;
}

/** Subset of the ElevenLabs conversation payload we rely on. */
export interface ConversationSummary {
  conversation_id: string;
  agent_id: string;
  status?: string;
  transcript: ConversationTranscriptMessage[];
  metadata?: Record<string, unknown>;
}

/**
 * ElevenLabs reports a conversation as one of these once we ask for it. We
 * treat anything in `FINAL_STATUSES` as "the transcript is now stable —
 * either it's complete or it never will be". Anything else we keep polling.
 *
 * Note: real-world responses observed include `'done'`, `'ended'` and
 * `'completed'` depending on API version. We accept all three to stay
 * forwards-compatible without a hard dependency on the exact spelling.
 */
const FINAL_STATUSES = new Set(['done', 'ended', 'completed', 'processed']);
const FAILED_STATUSES = new Set(['failed', 'error', 'cancelled', 'canceled']);

/**
 * Polling configuration for `waitForFinalTranscript`. Tunable via env so we
 * can dial up the timeout in production without redeploying code if
 * ElevenLabs gets slower.
 */
function readPollConfig() {
  const intervalMs = Number(
    process.env.ELEVENLABS_TRANSCRIPT_POLL_INTERVAL_MS ?? 2000,
  );
  const maxAttempts = Number(
    process.env.ELEVENLABS_TRANSCRIPT_POLL_MAX_ATTEMPTS ?? 45,
  );
  return {
    intervalMs:
      Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : 2000,
    maxAttempts:
      Number.isFinite(maxAttempts) && maxAttempts > 0 ? maxAttempts : 45,
  };
}

/**
 * ElevenlabsService is responsible for obtaining short-lived signed URLs from
 * the ElevenLabs Conversational AI API.
 *
 * Why a backend proxy instead of calling ElevenLabs directly from the browser?
 *  - The xi-api-key must never be exposed to the client.
 *  - The signed URL is ephemeral (~minutes TTL) and scoped to one session,
 *    so the client cannot reuse or share it.
 *  - ClerkAuthGuard on the controller ensures only authenticated users can
 *    request tokens.
 */
@Injectable()
export class ElevenlabsService {
  private readonly logger = new Logger(ElevenlabsService.name);

  private readonly SIGNED_URL_ENDPOINT =
    'https://api.elevenlabs.io/v1/convai/conversation/get_signed_url';

  private readonly CONVERSATION_ENDPOINT =
    'https://api.elevenlabs.io/v1/convai/conversations';

  /**
   * Fetches a signed WebRTC session URL for the given ElevenLabs agent.
   *
   * @param agentId  The ElevenLabs agent ID to start a conversation with.
   * @returns        The signed URL string ready to pass to the browser SDK.
   * @throws         InternalServerErrorException if the ElevenLabs API call fails.
   */
  async getSignedUrl(agentId: string): Promise<string> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'ELEVENLABS_API_KEY is not configured',
      );
    }

    const url = `${this.SIGNED_URL_ENDPOINT}?agent_id=${encodeURIComponent(agentId)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'xi-api-key': apiKey,
        },
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.error(
          `ElevenLabs API returned ${response.status} for agent ${agentId}: ${body}`,
        );
        throw new InternalServerErrorException(
          `Failed to obtain signed URL from ElevenLabs (${response.status})`,
        );
      }

      const data = (await response.json()) as SignedUrlResponse;
      this.logger.log(`Signed URL issued for agent ${agentId}`);
      return data.signed_url;
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error('Unexpected error calling ElevenLabs API', error);
      throw new InternalServerErrorException('Failed to reach ElevenLabs API');
    }
  }

  /**
   * Fetches the full transcript for a completed ElevenLabs conversation.
   *
   * Consumed by the evaluation engine to analyse what the candidate actually
   * said during the interview (as opposed to what they claimed on their CV).
   *
   * @param conversationId  ID returned from `conversation.getId()` on the client
   * @throws NotFoundException           if the conversation does not exist
   * @throws InternalServerErrorException if the API call fails or the key is missing
   */
  async getConversationTranscript(
    conversationId: string,
  ): Promise<ConversationSummary> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'ELEVENLABS_API_KEY is not configured',
      );
    }

    const url = `${this.CONVERSATION_ENDPOINT}/${encodeURIComponent(conversationId)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'xi-api-key': apiKey },
      });

      if (response.status === 404) {
        throw new NotFoundException(
          `ElevenLabs conversation ${conversationId} not found`,
        );
      }

      if (!response.ok) {
        const body = await response.text();
        this.logger.error(
          `ElevenLabs API returned ${response.status} for conversation ${conversationId}: ${body}`,
        );
        throw new InternalServerErrorException(
          `Failed to fetch conversation from ElevenLabs (${response.status})`,
        );
      }

      const data = (await response.json()) as ConversationSummary;
      this.logger.log(
        `Transcript fetched for conversation ${conversationId} (status=${data.status ?? 'unknown'}, messages=${data.transcript?.length ?? 0})`,
      );
      return data;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      this.logger.error(
        'Unexpected error calling ElevenLabs conversations API',
        error,
      );
      throw new InternalServerErrorException('Failed to reach ElevenLabs API');
    }
  }

  /**
   * Polls the ElevenLabs conversations endpoint until either:
   *  - the conversation reports a final status AND has a non-empty transcript
   *    → returns the payload
   *  - the conversation reports a failed/cancelled status → throws
   *  - we exceed the polling budget → throws InternalServerError so the
   *    candidate sees "evaluation failed, retry" instead of a silent 0-score.
   *
   * **Why this exists**: directly after the WebRTC session ends, ElevenLabs
   * is still processing audio → STT → transcript. A naive
   * `getConversationTranscript()` called immediately returns
   * `{ status: 'processing', transcript: [] }` (or 404 for a beat). The
   * Gemini evaluator then receives an empty transcript and scores
   * `interviewScore: 0` — exactly the bug we hit in production where
   * dashboard rows showed 0/100. Poll until the transcript is actually
   * stable before handing it to the evaluator.
   */
  /**
   * Fetch the rendered audio for a finished conversation. Used by the
   * Interview Replay feature.
   *
   * Returns `{ stream, contentType, contentLength }` so the controller can
   * pipe straight to the response without buffering the whole audio in
   * memory — interviews can be 15+ minutes of mp3 / opus.
   *
   * @throws NotFoundException           if the conversation does not exist
   * @throws InternalServerErrorException on any other API or network error
   */
  async getConversationAudio(conversationId: string): Promise<{
    stream: ReadableStream<Uint8Array>;
    contentType: string;
    contentLength: number | null;
  }> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'ELEVENLABS_API_KEY is not configured',
      );
    }

    const url = `${this.CONVERSATION_ENDPOINT}/${encodeURIComponent(conversationId)}/audio`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: { 'xi-api-key': apiKey },
      });
    } catch (error) {
      this.logger.error(
        `Network error fetching audio for conversation ${conversationId}`,
        error,
      );
      throw new InternalServerErrorException('Failed to reach ElevenLabs API');
    }

    if (response.status === 404) {
      throw new NotFoundException(
        `Audio for conversation ${conversationId} not found`,
      );
    }
    if (!response.ok) {
      const body = await response.text();
      this.logger.error(
        `ElevenLabs audio API returned ${response.status} for ${conversationId}: ${body.slice(0, 200)}`,
      );
      throw new InternalServerErrorException(
        `Failed to fetch audio (${response.status})`,
      );
    }

    if (!response.body) {
      throw new InternalServerErrorException(
        'ElevenLabs returned an empty audio body',
      );
    }

    const contentLengthHeader = response.headers.get('content-length');
    return {
      stream: response.body,
      contentType: response.headers.get('content-type') ?? 'audio/mpeg',
      contentLength: contentLengthHeader
        ? Number.parseInt(contentLengthHeader, 10)
        : null,
    };
  }

  async waitForFinalTranscript(
    conversationId: string,
  ): Promise<ConversationSummary> {
    const { intervalMs, maxAttempts } = readPollConfig();
    let lastStatus: string | undefined;
    let lastMessageCount = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let summary: ConversationSummary | null = null;
      try {
        summary = await this.getConversationTranscript(conversationId);
      } catch (error) {
        // ElevenLabs sometimes 404s briefly right after the session ends —
        // the conversation row hasn't propagated yet. Retry a handful of
        // times, then escalate.
        if (error instanceof NotFoundException && attempt <= 5) {
          await sleep(intervalMs);
          continue;
        }
        throw error;
      }

      lastStatus = summary.status;
      lastMessageCount = summary.transcript?.length ?? 0;

      const status = (summary.status ?? '').toLowerCase();
      if (FAILED_STATUSES.has(status)) {
        throw new InternalServerErrorException(
          `ElevenLabs reported the conversation as ${summary.status}; cannot evaluate.`,
        );
      }

      if (FINAL_STATUSES.has(status) && lastMessageCount > 0) {
        if (attempt > 1) {
          this.logger.log(
            `Transcript ready for conversation ${conversationId} after ${attempt} attempt(s) (status=${summary.status}, messages=${lastMessageCount})`,
          );
        }
        return summary;
      }

      // Not ready yet — back off and try again.
      if (attempt < maxAttempts) {
        await sleep(intervalMs);
      }
    }

    // Out of retries. Fail loudly so the caller surfaces a real error to
    // the candidate rather than persisting a junk 0-score evaluation.
    this.logger.error(
      `Transcript never finalised for conversation ${conversationId} after ${maxAttempts} attempts (last status=${lastStatus ?? 'unknown'}, messages=${lastMessageCount})`,
    );
    throw new InternalServerErrorException(
      'Interview transcript was not ready in time. Please retry the evaluation in a moment.',
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
