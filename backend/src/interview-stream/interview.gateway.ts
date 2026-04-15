import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import type { WsResponse } from '@nestjs/websockets';
import { UseGuards, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WsAuthGuard } from '../common/guards/ws-auth.guard';
import { OpenaiRealtimeService } from './openai-realtime.service';

/** Payload the client sends when starting an interview session. */
interface StartInterviewPayload {
  interviewId: string;
}

/** Payload for each audio chunk streamed from the client microphone. */
interface AudioInPayload {
  interviewId: string;
  /** Base64-encoded PCM16 audio chunk captured from the browser. */
  audio: string;
}

/**
 * InterviewGateway is the Socket.IO WebSocket gateway that brokers real-time
 * audio between the candidate's browser and the OpenAI Realtime API.
 *
 * Connection flow:
 *   1. Client connects with `{ auth: { token: "<clerk_jwt>" } }` in handshake
 *   2. WsAuthGuard verifies the token; socket.data.auth is populated
 *   3. Client emits `start_interview` with the interviewId
 *   4. Gateway opens an OpenAI Realtime session for that interviewId
 *   5. Client streams `audio_in` frames; gateway forwards them to OpenAI
 *   6. OpenAI audio deltas are emitted back to the client as `audio_out`
 *
 * Namespace: /interview-stream (avoids collisions with other gateways)
 * CORS origin is read from FRONTEND_URL env var, defaulting to localhost:3001.
 */
@WebSocketGateway({
  namespace: '/interview-stream',
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
    credentials: true,
  },
})
export class InterviewGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private readonly server: Server;

  private readonly logger = new Logger(InterviewGateway.name);

  constructor(private readonly openaiService: OpenaiRealtimeService) {}

  // ---------------------------------------------------------------------------
  // Lifecycle hooks
  // ---------------------------------------------------------------------------

  /**
   * Fires when a new Socket.IO client connects. We do NOT enforce auth here
   * because Socket.IO connection events run before guards. Per-message guards
   * (WsAuthGuard) protect individual event handlers instead.
   */
  handleConnection(client: Socket): void {
    this.logger.log(`Client connected (socketId=${client.id})`);
  }

  /**
   * Fires when a client disconnects. Tears down any active OpenAI session that
   * was bound to this socket's interviewId.
   */
  handleDisconnect(client: Socket): void {
    const interviewId: string | undefined = client.data.interviewId as string | undefined;
    this.logger.log(
      `Client disconnected (socketId=${client.id}, interviewId=${interviewId ?? 'none'})`,
    );

    if (interviewId) {
      this.openaiService.disconnectFromOpenAI(interviewId);
    }
  }

  // ---------------------------------------------------------------------------
  // Message handlers
  // ---------------------------------------------------------------------------

  /**
   * Handles `start_interview` event.
   *
   * Authenticates the socket (via WsAuthGuard), stores the interviewId on the
   * socket, joins a room named after the interviewId, and opens the OpenAI
   * Realtime connection. Audio deltas received from OpenAI are forwarded to
   * the room so all participants (e.g. recruiter observer) can receive them.
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('start_interview')
  async handleStartInterview(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: StartInterviewPayload,
  ): Promise<WsResponse<{ status: string }>> {
    const { interviewId } = payload;
    const userId = (client.data.auth as { sub: string })?.sub ?? 'unknown';

    this.logger.log(
      `start_interview (socketId=${client.id}, interviewId=${interviewId}, userId=${userId})`,
    );

    // Store interviewId on socket for cleanup on disconnect
    client.data.interviewId = interviewId;

    // Join a room so we can broadcast audio_out to all room members
    await client.join(interviewId);

    // Open OpenAI Realtime connection; forward audio deltas to the room
    this.openaiService.connectToOpenAI(interviewId, (chunk: Buffer) => {
      this.server.to(interviewId).emit('audio_out', {
        interviewId,
        audio: chunk.toString('base64'),
      });
    });

    return { event: 'start_interview', data: { status: 'started' } };
  }

  /**
   * Handles `audio_in` events — raw PCM16 audio chunks from the browser mic.
   *
   * The WsAuthGuard re-validates the token on every message to prevent
   * token-theft mid-session scenarios. Forwards the audio to OpenAI.
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('audio_in')
  handleAudioIn(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: AudioInPayload,
  ): void {
    const { interviewId, audio } = payload;

    this.logger.debug(
      `audio_in received (socketId=${client.id}, interviewId=${interviewId}, bytes=${audio.length})`,
    );

    this.openaiService.sendAudio(interviewId, audio);
  }

  /**
   * Handles `end_interview` event — graceful teardown requested by the client.
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('end_interview')
  handleEndInterview(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { interviewId: string },
  ): WsResponse<{ status: string }> {
    const { interviewId } = payload;

    this.logger.log(
      `end_interview (socketId=${client.id}, interviewId=${interviewId})`,
    );

    this.openaiService.disconnectFromOpenAI(interviewId);
    client.leave(interviewId);
    client.data.interviewId = undefined;

    return { event: 'end_interview', data: { status: 'ended' } };
  }
}
