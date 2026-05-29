import { AtsProvider } from '@prisma/client';
import {
  AtsAdapterContext,
  AtsConnectionResult,
  AtsProviderClient,
  AtsPushResult,
} from '../ats-provider-client.interface';
import { GreenhouseAdapter } from './greenhouse.adapter';

export { GreenhouseAdapter } from './greenhouse.adapter';

/**
 * Base adapter for a provider whose live client is not built yet.
 *
 * Greenhouse now ships a real Harvest API client (`GreenhouseAdapter`); Lever,
 * Ashby, and Workable still resolve to one of these stubs. The sync engine
 * wiring is identical either way: credentials are encrypted/stored, the adapter
 * is selected by provider and constructed with decrypted context — only the
 * actual HTTP calls differ. Each stub method returns a clearly-marked
 * NOT_IMPLEMENTED result (never silently succeeds), so a recruiter sees an
 * honest "coming soon" status rather than a fake "connected".
 *
 * To ship a real provider: replace its entry in `ADAPTER_BY_PROVIDER` with a
 * class that makes real API calls (see `GreenhouseAdapter`). Nothing else in
 * the engine changes.
 */
export abstract class NotImplementedAtsAdapter implements AtsProviderClient {
  abstract readonly provider: AtsProvider;

  // The decrypted credentials are intentionally accepted (so the seam is
  // real) even though the stub doesn't use them yet.
  constructor(protected readonly ctx: AtsAdapterContext) {}

  protected notImplementedMessage(): string {
    return `${this.provider} ATS integration is not implemented yet — credentials are stored securely and the sync engine is wired, but no live API client ships in this build.`;
  }

  testConnection(): Promise<AtsConnectionResult> {
    return Promise.resolve({
      ok: false,
      message: this.notImplementedMessage(),
    });
  }

  pushCandidate(): Promise<AtsPushResult> {
    return Promise.resolve({
      ok: false,
      externalId: null,
      message: this.notImplementedMessage(),
    });
  }
}

export class LeverAdapter extends NotImplementedAtsAdapter {
  readonly provider = AtsProvider.LEVER;
}

export class AshbyAdapter extends NotImplementedAtsAdapter {
  readonly provider = AtsProvider.ASHBY;
}

export class WorkableAdapter extends NotImplementedAtsAdapter {
  readonly provider = AtsProvider.WORKABLE;
}

/**
 * Select and construct the adapter for a provider. The `satisfies` map gives a
 * compile-time guarantee that every `AtsProvider` enum member has an adapter —
 * add a provider to the enum and this stops compiling until you wire one up.
 */
const ADAPTER_BY_PROVIDER = {
  [AtsProvider.GREENHOUSE]: GreenhouseAdapter,
  [AtsProvider.LEVER]: LeverAdapter,
  [AtsProvider.ASHBY]: AshbyAdapter,
  [AtsProvider.WORKABLE]: WorkableAdapter,
} satisfies Record<
  AtsProvider,
  new (ctx: AtsAdapterContext) => AtsProviderClient
>;

export function createAtsAdapter(
  provider: AtsProvider,
  ctx: AtsAdapterContext,
): AtsProviderClient {
  const AdapterClass = ADAPTER_BY_PROVIDER[provider];
  return new AdapterClass(ctx);
}
