import { Module } from '@nestjs/common';
import { InterviewGateway } from './interview.gateway';
import { OpenaiRealtimeService } from './openai-realtime.service';

/**
 * InterviewStreamModule bundles the WebSocket gateway and the OpenAI Realtime
 * service that together form the real-time audio interview engine.
 *
 * It deliberately has no REST controllers — all communication is via
 * Socket.IO events defined in InterviewGateway.
 */
@Module({
  providers: [InterviewGateway, OpenaiRealtimeService],
  exports: [OpenaiRealtimeService],
})
export class InterviewStreamModule {}
