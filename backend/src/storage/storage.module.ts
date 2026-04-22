import { Global, Module } from '@nestjs/common';
import { LocalStorageProvider } from './local-storage.provider';
import { STORAGE_PROVIDER } from './storage.interface';
import { FilesController } from './files.controller';

/**
 * StorageModule binds `IStorageProvider` to a concrete implementation. Today
 * that is `LocalStorageProvider`; in production this becomes a one-line swap
 * to an S3 / GCS / R2 provider — zero changes elsewhere.
 *
 * Marked `@Global` so any module can inject `STORAGE_PROVIDER` without an
 * explicit `imports: [StorageModule]` — matches how `PrismaModule` is wired.
 */
@Global()
@Module({
  controllers: [FilesController],
  providers: [
    LocalStorageProvider,
    {
      provide: STORAGE_PROVIDER,
      useExisting: LocalStorageProvider,
    },
  ],
  exports: [STORAGE_PROVIDER, LocalStorageProvider],
})
export class StorageModule {}
