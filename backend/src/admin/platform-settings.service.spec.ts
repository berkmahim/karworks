import { mockDeep, mockReset, DeepMockProxy } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformSettingsService } from './platform-settings.service';

describe('PlatformSettingsService', () => {
  let service: PlatformSettingsService;
  let prisma: DeepMockProxy<PrismaService>;
  const ORIGINAL_ENV = process.env.VISUAL_AFFECT_ENABLED;

  beforeEach(() => {
    prisma = mockDeep<PrismaService>();
    service = new PlatformSettingsService(prisma);
    delete process.env.VISUAL_AFFECT_ENABLED;
  });

  afterEach(() => {
    mockReset(prisma);
    if (ORIGINAL_ENV === undefined) delete process.env.VISUAL_AFFECT_ENABLED;
    else process.env.VISUAL_AFFECT_ENABLED = ORIGINAL_ENV;
  });

  it('falls back to the env default when there is no DB override', async () => {
    prisma.platformSetting.findUnique.mockResolvedValue(null);

    await expect(service.isVisualAffectEnabled()).resolves.toBe(false);

    process.env.VISUAL_AFFECT_ENABLED = 'true';
    await expect(service.isVisualAffectEnabled()).resolves.toBe(true);
  });

  it('prefers the DB override over the env default', async () => {
    process.env.VISUAL_AFFECT_ENABLED = 'false';
    prisma.platformSetting.findUnique.mockResolvedValue({
      id: 's1',
      key: 'visualAffectEnabled',
      value: true,
      updatedBy: 'user_admin',
      updatedAt: new Date(),
    } as never);

    await expect(service.isVisualAffectEnabled()).resolves.toBe(true);
  });

  it('lists known settings with their effective values + overridden flag', async () => {
    prisma.platformSetting.findMany.mockResolvedValue([
      { key: 'visualAffectEnabled', value: true } as never,
    ]);

    const list = await service.list();
    const flag = list.find((s) => s.key === 'visualAffectEnabled');
    expect(flag).toMatchObject({
      value: true,
      overridden: true,
      type: 'boolean',
    });
  });

  it('rejects unknown keys', () => {
    expect(service.isKnownKey('visualAffectEnabled')).toBe(true);
    expect(service.isKnownKey('nope')).toBe(false);
  });

  it('upserts an override and returns the new view', async () => {
    prisma.platformSetting.upsert.mockResolvedValue({} as never);
    prisma.platformSetting.findMany.mockResolvedValue([
      { key: 'visualAffectEnabled', value: true } as never,
    ]);

    const view = await service.set('visualAffectEnabled', true, 'user_admin');

    expect(prisma.platformSetting.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { key: 'visualAffectEnabled' } }),
    );
    expect(view.value).toBe(true);
  });
});
