import {
  Controller,
  Get,
  Inject,
  Optional,
  Param,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { LocalStorageProvider } from './local-storage.provider';

/**
 * GET /files/:name — streams a local file stored by `LocalStorageProvider`.
 *
 * Only wired up when the local provider is bound. Cloud providers issue their
 * own URLs (pre-signed S3, CDN, etc.) so this endpoint is a no-op in those
 * deployments.
 */
@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(
    @Optional() private readonly local?: LocalStorageProvider,
  ) {}

  @Get(':name')
  @ApiOperation({
    summary: 'Stream a locally-stored file by its storage path',
    description:
      'Serves files persisted by the local storage provider. Path traversal ' +
      'is blocked by the provider itself; this endpoint is a thin passthrough.',
  })
  @ApiParam({ name: 'name', description: 'Opaque storage path returned by uploadFile' })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 404, description: 'File not found or invalid path' })
  streamFile(
    @Param('name') name: string,
    @Res() res: Response,
  ): void {
    if (!this.local) {
      res.status(404).end();
      return;
    }
    const stream = this.local.openStream(name);
    stream.pipe(res);
  }
}
