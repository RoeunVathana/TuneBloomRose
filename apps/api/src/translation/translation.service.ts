import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { SupportedTargetLang } from './dto/translate.dto';

const KHMER_REGEX = /[\u1780-\u17FF]/;
const LATIN_REGEX = /[A-Za-z]/;
const MAX_MEM_CACHE = 1000;
const REQUEST_TIMEOUT_MS = 5000;

@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);
  private readonly memoryCache = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private hashText(text: string): string {
    return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
  }

  private memKey(hash: string, target: SupportedTargetLang): string {
    return `${target}:${hash}`;
  }

  private setMem(key: string, value: string) {
    if (this.memoryCache.size >= MAX_MEM_CACHE) {
      const oldest = this.memoryCache.keys().next().value;
      if (oldest) this.memoryCache.delete(oldest);
    }
    this.memoryCache.set(key, value);
  }

  private needsTranslation(text: string, target: SupportedTargetLang): boolean {
    if (!text) return false;
    if (target === 'km') {
      // Skip if text has no Latin letters (already Khmer, digits, or symbols)
      return LATIN_REGEX.test(text);
    }
    // For target='en', only translate strings containing Khmer characters
    return KHMER_REGEX.test(text);
  }

  async translateText(rawText: string, target: SupportedTargetLang): Promise<string> {
    const clean = (rawText || '').trim();
    if (!clean) return '';
    const map = await this.translateBatch([clean], target);
    return map[clean] ?? clean;
  }

  async translateBatch(
    rawTexts: string[],
    target: SupportedTargetLang,
  ): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    const uniqueClean = Array.from(
      new Set(
        rawTexts
          .map((t) => (t || '').trim())
          .filter((t) => t.length > 0 && t.length <= 500),
      ),
    ).slice(0, 50);

    if (uniqueClean.length === 0) {
      return result;
    }

    const toLookupDb: { text: string; hash: string }[] = [];

    for (const text of uniqueClean) {
      if (!this.needsTranslation(text, target)) {
        result[text] = text;
        continue;
      }
      const hash = this.hashText(text);
      const cached = this.memoryCache.get(this.memKey(hash, target));
      if (cached !== undefined) {
        result[text] = cached;
      } else {
        toLookupDb.push({ text, hash });
      }
    }

    if (toLookupDb.length === 0) {
      return result;
    }

    // Check PostgreSQL persistent translation cache in one batch query
    const dbRows = await this.prisma.translationCache.findMany({
      where: {
        targetLang: target,
        sourceHash: { in: toLookupDb.map((item) => item.hash) },
      },
      select: {
        sourceHash: true,
        translatedText: true,
      },
    });

    const dbByHash = new Map(dbRows.map((row) => [row.sourceHash, row.translatedText]));
    const uncached: { text: string; hash: string }[] = [];

    for (const item of toLookupDb) {
      const hit = dbByHash.get(item.hash);
      if (hit !== undefined) {
        result[item.text] = hit;
        this.setMem(this.memKey(item.hash, target), hit);
      } else {
        uncached.push(item);
      }
    }

    if (uncached.length === 0) {
      return result;
    }

    // Translate uncached strings concurrently in small chunks of 5
    const chunkSize = 5;
    for (let i = 0; i < uncached.length; i += chunkSize) {
      const chunk = uncached.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map(async ({ text, hash }) => {
          const translated = await this.fetchRemoteTranslation(text, target);
          result[text] = translated;

          // Only cache when translation succeeded (or returned valid text)
          if (translated && translated !== text) {
            this.setMem(this.memKey(hash, target), translated);
            try {
              await this.prisma.translationCache.upsert({
                where: {
                  sourceHash_targetLang: {
                    sourceHash: hash,
                    targetLang: target,
                  },
                },
                update: { translatedText: translated },
                create: {
                  sourceHash: hash,
                  targetLang: target,
                  sourceText: text,
                  translatedText: translated,
                },
              });
            } catch (err) {
              this.logger.warn(
                `Failed to cache translation for "${text.slice(0, 30)}": ${
                  err instanceof Error ? err.message : String(err)
                }`,
              );
            }
          }
        }),
      );
    }

    return result;
  }

  private async fetchRemoteTranslation(
    text: string,
    target: SupportedTargetLang,
  ): Promise<string> {
    const apiKey = this.config.get<string>('GOOGLE_TRANSLATE_API_KEY')?.trim();

    if (apiKey) {
      try {
        const res = await this.fetchWithTimeout(
          `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: text, target, format: 'text' }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            data?: { translations?: { translatedText?: string }[] };
          };
          const out = data.data?.translations?.[0]?.translatedText?.trim();
          if (out) return out;
        }
      } catch (err) {
        this.logger.warn(
          `Cloud Translate API fallback: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // Live Google Translate endpoint (works out of the box with zero API key)
    const callGtx = async (query: string): Promise<string | null> => {
      const sourceLang = target === 'km' ? 'en' : 'km';
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${target}&dt=t&q=${encodeURIComponent(
        query,
      )}`;
      const res = await this.fetchWithTimeout(url, { method: 'GET' });
      if (!res.ok) return null;
      const data = (await res.json()) as unknown;
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = (data[0] as unknown[])
          .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
          .join('')
          .trim();
        return joined || null;
      }
      return null;
    };

    try {
      const first = await callGtx(text);
      if (first && first.toLowerCase() !== text.toLowerCase()) {
        return first;
      }
      // Title-Case English song/genre names are sometimes treated as proper nouns;
      // retrying in lowercase translates the real words accurately into Khmer.
      if (target === 'km' && /[A-Z]/.test(text)) {
        const lower = await callGtx(text.toLowerCase());
        if (lower && lower.toLowerCase() !== text.toLowerCase()) {
          return lower;
        }
      }
      if (first) return first;
    } catch (err) {
      this.logger.warn(
        `Live translation failed for "${text.slice(0, 32)}": ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }

    return text;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }
}
