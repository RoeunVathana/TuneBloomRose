import type { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { TranslationService } from './translation.service';

describe('TranslationService', () => {
  let service: TranslationService;
  let prisma: {
    translationCache: {
      findMany: jest.Mock;
      upsert: jest.Mock;
    };
  };
  let config: { get: jest.Mock };
  const originalFetch = global.fetch;

  beforeEach(() => {
    prisma = {
      translationCache: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    config = { get: jest.fn().mockReturnValue(undefined) };
    service = new TranslationService(
      prisma as unknown as PrismaService,
      config as unknown as ConfigService,
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns cached Khmer translation from Postgres without remote fetch', async () => {
    const hash = crypto.createHash('sha256').update('Tea & Raindrops', 'utf8').digest('hex');
    prisma.translationCache.findMany.mockResolvedValue([
      { sourceHash: hash, translatedText: 'តែ និង ដំណក់ទឹកភ្លៀង' },
    ]);
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const res = await service.translateBatch(['Tea & Raindrops'], 'km');

    expect(res['Tea & Raindrops']).toBe('តែ និង ដំណក់ទឹកភ្លៀង');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('fetches live translation on cache miss and persists to TranslationCache', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [[['ទឹកសន្សើមពេលព្រឹកព្រលឹម', 'Morning Dew Prelude']]],
    }) as unknown as typeof fetch;

    const out = await service.translateText('Morning Dew Prelude', 'km');

    expect(out).toBe('ទឹកសន្សើមពេលព្រឹកព្រលឹម');
    expect(prisma.translationCache.upsert).toHaveBeenCalledTimes(1);
  });

  it('falls back safely to original text if remote translator is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    const out = await service.translateText('Rosewater Reverie', 'km');

    expect(out).toBe('Rosewater Reverie');
    expect(prisma.translationCache.upsert).not.toHaveBeenCalled();
  });
});
