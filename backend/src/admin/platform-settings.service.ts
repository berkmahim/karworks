import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isVisualAffectEnabled as envVisualAffectEnabled } from '../common/config/feature-flags';

/**
 * Known runtime settings: a DB override (PlatformSetting) layered over the
 * env/constant default. The admin Config screen reads `list()` and writes
 * `set()`; product code reads typed getters (e.g. `isVisualAffectEnabled()`),
 * so flipping a flag in the panel takes effect without a redeploy.
 */
export type PlatformSettingKey = 'visualAffectEnabled';

interface SettingDef {
  key: PlatformSettingKey;
  type: 'boolean';
  label: string;
  description: string;
  default: () => boolean;
}

const SETTINGS: SettingDef[] = [
  {
    key: 'visualAffectEnabled',
    type: 'boolean',
    label: 'Visual affect analysis',
    description:
      'Camera-derived affect signals during interviews. Disabled by default for compliance.',
    default: () => envVisualAffectEnabled(),
  },
];

export interface PlatformSettingView {
  key: PlatformSettingKey;
  type: 'boolean';
  label: string;
  description: string;
  value: boolean;
  /** True when an explicit DB override exists (otherwise the env/default applies). */
  overridden: boolean;
}

@Injectable()
export class PlatformSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Effective boolean: DB override if present, else the env/constant default. */
  private async getBool(key: PlatformSettingKey): Promise<boolean> {
    const def = SETTINGS.find((s) => s.key === key);
    const fallback = def ? def.default() : false;
    const row = await this.prisma.platformSetting.findUnique({
      where: { key },
    });
    if (!row) return fallback;
    return typeof row.value === 'boolean' ? row.value : fallback;
  }

  async isVisualAffectEnabled(): Promise<boolean> {
    return this.getBool('visualAffectEnabled');
  }

  /** All known settings with their current effective values, for the panel. */
  async list(): Promise<PlatformSettingView[]> {
    const rows = await this.prisma.platformSetting.findMany();
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    return SETTINGS.map((def) => {
      const override = byKey.get(def.key);
      const overridden = typeof override === 'boolean';
      return {
        key: def.key,
        type: def.type,
        label: def.label,
        description: def.description,
        value: overridden ? override : def.default(),
        overridden,
      };
    });
  }

  isKnownKey(key: string): key is PlatformSettingKey {
    return SETTINGS.some((s) => s.key === key);
  }

  async set(
    key: PlatformSettingKey,
    value: boolean,
    updatedBy: string,
  ): Promise<PlatformSettingView> {
    await this.prisma.platformSetting.upsert({
      where: { key },
      create: { key, value: value as Prisma.InputJsonValue, updatedBy },
      update: { value: value as Prisma.InputJsonValue, updatedBy },
    });
    const view = (await this.list()).find((s) => s.key === key);
    return view!;
  }
}
