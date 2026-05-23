import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ReadStream } from 'node:fs';
import { IStorageProvider } from './storage.interface';

/**
 * Filesystem-backed implementation of `IStorageProvider`.
 *
 * Writes uploads to `STORAGE_LOCAL_ROOT` (defaults to `./uploads` at the repo
 * root) and resolves paths to URLs served by `FilesController`. Used in dev
 * and for small self-hosted deployments; production should swap to an S3/GCS
 * provider with the same contract.
 *
 * Path scheme: `<uuid>.<ext>` — flat, collision-free, no user-input in the
 * filename (mitigates path traversal).
 */
@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;

  constructor() {
    this.rootDir = resolve(process.env.STORAGE_LOCAL_ROOT ?? 'uploads');
    this.publicBaseUrl =
      process.env.STORAGE_PUBLIC_BASE_URL ?? 'http://localhost:3000/files';
  }

  async uploadFile(file: Express.Multer.File): Promise<string> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new InternalServerErrorException(
        'Empty file buffer supplied to storage provider',
      );
    }

    await this.ensureRoot();

    // Use a UUID as the filename to avoid any caller-controlled path input.
    // `extname` only returns the trailing extension so it can't be a traversal.
    const ext = extname(file.originalname ?? '').toLowerCase();
    const safeId = `${randomUUID()}${ext}`;
    const fullPath = join(this.rootDir, safeId);

    try {
      await writeFile(fullPath, file.buffer);
      this.logger.log(
        `Stored file ${safeId} (${file.size ?? file.buffer.length} bytes)`,
      );
      return safeId;
    } catch (error) {
      this.logger.error(`Failed to write file ${safeId}`, error);
      throw new InternalServerErrorException('Could not persist uploaded file');
    }
  }

  getFileUrl(path: string): Promise<string> {
    if (!this.isSafePath(path)) {
      return Promise.reject(new NotFoundException('Invalid file path'));
    }
    return Promise.resolve(`${this.publicBaseUrl}/${encodeURIComponent(path)}`);
  }

  /**
   * Open a read stream for a stored file. Not part of `IStorageProvider`
   * because cloud providers serve bytes via their own URL — consumed only by
   * the local `FilesController`.
   */
  openStream(path: string): ReadStream {
    if (!this.isSafePath(path)) {
      throw new NotFoundException('Invalid file path');
    }
    const fullPath = join(this.rootDir, path);
    if (!existsSync(fullPath)) {
      throw new NotFoundException(`File ${path} not found`);
    }
    return createReadStream(fullPath);
  }

  private async ensureRoot(): Promise<void> {
    if (!existsSync(this.rootDir)) {
      await mkdir(this.rootDir, { recursive: true });
    }
  }

  /**
   * Guard against path traversal: reject anything that contains a path
   * separator, starts with a dot, or escapes the root when resolved.
   */
  private isSafePath(path: string): boolean {
    if (
      !path ||
      path.includes('/') ||
      path.includes('\\') ||
      path.includes(sep) ||
      path.startsWith('.')
    ) {
      return false;
    }
    const fullPath = resolve(this.rootDir, path);
    return fullPath.startsWith(this.rootDir + sep) || fullPath === this.rootDir;
  }
}
