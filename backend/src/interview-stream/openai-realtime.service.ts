import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import WebSocket from 'ws';

/** Shape of a tracked OpenAI Realtime session keyed by interviewId. */
interface RealtimeSession {
  ws: WebSocket;
  interviewId: string;
}

/**
 * OpenaiRealtimeService manages one WebSocket connection to the OpenAI Realtime
 * API per active interview session. It acts as the server-side proxy between
 * the candidate's browser (via InterviewGateway) and OpenAI.
 *
 * Responsibilities:
 *  - Open / close connections to wss://api.openai.com/v1/realtime
 *  - Forward raw PCM16 audio frames from the client to OpenAI
 *  - Receive audio deltas from OpenAI and expose them via a callback so the
 *    gateway can push them back to the correct Socket.IO room
 *
 * Audio buffering and session configuration will be added in Phase 5.
 */
@Injectable()
export class OpenaiRealtimeService implements OnModuleDestroy {
  private readonly logger = new Logger(OpenaiRealtimeService.name);

  /** Map of interviewId → active OpenAI WebSocket session. */
  private readonly sessions = new Map<string, RealtimeSession>();

  private readonly OPENAI_REALTIME_URL =
    'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-10-01';

  /**
   * Opens a new WebSocket connection to the OpenAI Realtime API for the given
   * interview session. Idempotent — calling it twice with the same interviewId
   * returns without creating a duplicate connection.
   *
   * @param interviewId  UUID of the Interview record (used as session key)
   * @param onAudioOut   Callback invoked with each audio delta received from
   *                     OpenAI so the gateway can forward it to the client
   */
  connectToOpenAI(
    interviewId: string,
    onAudioOut: (chunk: Buffer) => void,
  ): void {
    if (this.sessions.has(interviewId)) {
      this.logger.warn(
        `OpenAI session already exists for interview ${interviewId} — skipping`,
      );
      return;
    }

    this.logger.log(`Opening OpenAI Realtime connection for interview ${interviewId}`);

    const ws = new WebSocket(this.OPENAI_REALTIME_URL, {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'OpenAI-Beta': 'realtime=v1',
      },
    });

    this.sessions.set(interviewId, { ws, interviewId });

    ws.on('open', () => {
      this.logger.log(`OpenAI Realtime connected (interviewId=${interviewId})`);
    });

    ws.on('message', (data: WebSocket.RawData) => {
      try {
        const message = JSON.parse(data.toString()) as { type: string; delta?: string };
        this.logger.debug(
          `OpenAI → server | type=${message.type} interviewId=${interviewId}`,
        );

        // The Realtime API streams audio as base64-encoded PCM16 deltas
        if (message.type === 'response.audio.delta' && message.delta) {
          const audioBuffer = Buffer.from(message.delta, 'base64');
          onAudioOut(audioBuffer);
        }
      } catch (error) {
        this.logger.error(
          `Failed to parse OpenAI message (interviewId=${interviewId})`,
          error,
        );
      }
    });

    ws.on('error', (error: Error) => {
      this.logger.error(
        `OpenAI WebSocket error (interviewId=${interviewId})`,
        error.message,
      );
    });

    ws.on('close', (code: number, reason: Buffer) => {
      this.logger.log(
        `OpenAI Realtime disconnected (interviewId=${interviewId}) code=${code} reason=${reason.toString()}`,
      );
      this.sessions.delete(interviewId);
    });
  }

  /**
   * Forwards a raw audio chunk from the client to the OpenAI Realtime API.
   * The audio must be base64-encoded PCM16 before this call (gateway handles
   * the encoding).
   *
   * @param interviewId  Session key
   * @param audioBase64  Base64-encoded PCM16 audio chunk
   */
  sendAudio(interviewId: string, audioBase64: string): void {
    const session = this.sessions.get(interviewId);
    if (!session) {
      this.logger.warn(
        `No OpenAI session for interview ${interviewId} — dropping audio frame`,
      );
      return;
    }

    if (session.ws.readyState !== WebSocket.OPEN) {
      this.logger.warn(
        `OpenAI socket not ready (state=${session.ws.readyState}) — dropping frame`,
      );
      return;
    }

    const event = {
      type: 'input_audio_buffer.append',
      audio: audioBase64,
    };

    session.ws.send(JSON.stringify(event));
  }

  /**
   * Gracefully closes the OpenAI Realtime connection for an interview session.
   *
   * @param interviewId  Session key to tear down
   */
  disconnectFromOpenAI(interviewId: string): void {
    const session = this.sessions.get(interviewId);
    if (!session) return;

    this.logger.log(`Closing OpenAI Realtime connection (interviewId=${interviewId})`);
    session.ws.close();
    this.sessions.delete(interviewId);
  }

  /** Tears down all open sessions when the NestJS module shuts down. */
  onModuleDestroy(): void {
    for (const [interviewId] of this.sessions) {
      this.disconnectFromOpenAI(interviewId);
    }
    this.logger.log('All OpenAI Realtime sessions closed');
  }
}
