import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { MulterError } from 'multer';

/**
 * Maps Multer upload errors to clean HTTP responses.
 *
 * The case that matters is `LIMIT_FILE_SIZE`: a FileInterceptor
 * configured with `limits.fileSize` makes Multer abort the stream once
 * the cap is exceeded — which is what stops a giant upload from being
 * buffered into memory (a DoS vector). That abort is a raw `MulterError`
 * which, without this filter, surfaces as an opaque 500. Here it becomes
 * a clear 413; other Multer errors become a 400.
 */
@Catch(MulterError)
export class MulterExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(MulterExceptionFilter.name);

  catch(error: MulterError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    const status = tooLarge
      ? HttpStatus.PAYLOAD_TOO_LARGE
      : HttpStatus.BAD_REQUEST;
    const message = tooLarge
      ? 'Uploaded file is too large.'
      : `File upload rejected: ${error.message}`;
    this.logger.warn(`Multer rejected an upload (${error.code})`);
    response.status(status).json({ statusCode: status, message });
  }
}
