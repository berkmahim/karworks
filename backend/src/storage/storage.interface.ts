/**
 * Storage abstraction for binary file persistence (resumes, avatars, recordings).
 *
 * This interface intentionally hides the storage backend from callers so that
 * swapping from local disk to S3 / GCS / Cloudflare R2 in production requires
 * zero changes in consuming services — only the provider binding in
 * `StorageModule` is swapped.
 *
 * SOLID:
 *  - (S) Single responsibility: persistence only, no business rules.
 *  - (O) Open/closed: new providers implement this interface without
 *        modifying any service.
 *  - (L) Liskov: all providers honour the same contract (uploadFile returns
 *        an opaque path, getFileUrl resolves it to a publicly-fetchable URL).
 *  - (I) Interface segregation: consumers need only these two operations;
 *        no kitchen-sink storage surface.
 *  - (D) Dependency inversion: services depend on the abstraction, never on
 *        a concrete provider. Inject via the `STORAGE_PROVIDER` token.
 */
export interface IStorageProvider {
  /**
   * Persist the given file to the backing store.
   *
   * @param file  The multer file reference (buffer + originalname + mimetype).
   * @returns     An opaque storage path — stable and unique. Consumers treat
   *              it as a handle; only `getFileUrl` knows how to resolve it.
   */
  uploadFile(file: Express.Multer.File): Promise<string>;

  /**
   * Resolve a storage path to a URL the browser can fetch.
   *
   * For local disk this returns an `/files/<id>` URL served by this backend;
   * for S3/R2 it returns a pre-signed URL; for a public CDN it returns the
   * permanent asset URL. Callers must not parse the result.
   */
  getFileUrl(path: string): Promise<string>;
}

/**
 * Dependency-injection token used by NestJS to bind `IStorageProvider` to a
 * concrete implementation. Services consume it with
 * `@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider`.
 */
export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
