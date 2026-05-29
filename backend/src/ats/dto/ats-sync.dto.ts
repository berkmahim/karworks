import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Store/replace the encrypted API credentials for a provider. The plaintext
 * `credentials` blob is encrypted at rest (AES-256-GCM) immediately on
 * receipt and is never returned by any endpoint.
 */
export class StoreAtsCredentialsDto {
  @ApiProperty({
    description:
      'Provider API credential. Usually an API token; may be a JSON blob ' +
      '(e.g. {"apiKey":"...","subdomain":"acme"}) — the adapter defines the ' +
      'shape. Encrypted at rest immediately.',
    maxLength: 8192,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8192)
  credentials: string;
}

/** Body for triggering a single-candidate push to the provider. */
export class SyncCandidateDto {
  @ApiProperty({
    description: 'The sequential interview (candidate flow) id to push.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sequentialInterviewId: string;
}

export class AtsConnectionResultDto {
  @ApiProperty({ description: 'Whether the connection check succeeded.' })
  ok: boolean;

  @ApiProperty({
    description: 'Human-readable outcome (incl. NOT_IMPLEMENTED notice).',
  })
  message: string;
}

export class AtsSyncResultDto {
  @ApiProperty({ description: 'Whether the candidate push succeeded.' })
  ok: boolean;

  @ApiProperty({
    description: 'Provider-side record id, when one was created.',
    nullable: true,
  })
  externalId: string | null;

  @ApiProperty({ description: 'Human-readable outcome.' })
  message: string;
}
