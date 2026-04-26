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
  role: 'user' | 'agent' | string;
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
        `Transcript fetched for conversation ${conversationId} (${data.transcript?.length ?? 0} messages)`,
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
}
