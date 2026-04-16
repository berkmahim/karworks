import { Module } from '@nestjs/common';
import { ElevenlabsController } from './elevenlabs.controller';
import { ElevenlabsService } from './elevenlabs.service';

/**
 * ElevenlabsModule encapsulates the signed URL token service used by the
 * interview room to establish a WebRTC Conversational AI session.
 */
@Module({
  controllers: [ElevenlabsController],
  providers: [ElevenlabsService],
  exports: [ElevenlabsService],
})
export class ElevenlabsModule {}
