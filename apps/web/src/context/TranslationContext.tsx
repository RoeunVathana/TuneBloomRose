'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { Locale } from '@/lib/i18n';

const KHMER_REGEX = /[\u1780-\u17FF]/;
const LATIN_REGEX = /[A-Za-z]/;
const CACHE_STORAGE_KEY = 'bloomrose_backend_tr_v1';

interface TranslationContextValue {
  getTranslated: (text: string | null | undefined) => string;
  requestTranslation: (text: string | null | undefined) => void;
}

const TranslationContext = createContext<TranslationContextValue | undefined>(undefined);

function needsBackendTranslation(text: string, locale: Locale): boolean {
  if (!text) return false;
  if (locale === 'km') return LATIN_REGEX.test(text);
  return KHMER_REGEX.test(text);
}

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const { locale } = usePreferences();
  const [cache, setCache] = useState<Record<string, string>>({});
  const cacheRef = useRef<Record<string, string>>({});
  const pendingRef = useRef<Map<Locale, Set<string>>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate persisted client-side translation cache once
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === 'object') {
          cacheRef.current = parsed;
          setCache(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const flushQueue = useCallback(async () => {
    timerRef.current = null;
    const entries = Array.from(pendingRef.current.entries());
    pendingRef.current.clear();

    for (const [target, textSet] of entries) {
      const batch = Array.from(textSet).filter((t) => !inFlightRef.current.has(`${target}:${t}`));
      if (batch.length === 0) continue;

      // Chunk to max 40 per request (backend allows up to 50)
      for (let i = 0; i < batch.length; i += 40) {
        const slice = batch.slice(i, i + 40);
        slice.forEach((t) => inFlightRef.current.add(`${target}:${t}`));

        try {
          const res = await api.translateBatch(slice, target);
          const next = { ...cacheRef.current };
          let changed = false;

          for (const [src, translated] of Object.entries(res.translations || {})) {
            const key = `${target}:${src}`;
            if (translated && next[key] !== translated) {
              next[key] = translated;
              changed = true;
            }
          }

          if (changed) {
            cacheRef.current = next;
            setCache(next);
            try {
              const keys = Object.keys(next);
              const trimmed =
                keys.length > 600
                  ? Object.fromEntries(keys.slice(keys.length - 600).map((k) => [k, next[k]]))
                  : next;
              window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
            } catch {
              // ignore storage quota errors
            }
          }
        } catch {
          // Silently keep original text if API is momentarily unavailable
        } finally {
          slice.forEach((t) => inFlightRef.current.delete(`${target}:${t}`));
        }
      }
    }
  }, []);

  const requestTranslation = useCallback(
    (rawText: string | null | undefined) => {
      const clean = (rawText || '').trim();
      if (!clean || clean.length > 500) return;
      if (!needsBackendTranslation(clean, locale)) return;

      const key = `${locale}:${clean}`;
      if (cacheRef.current[key] !== undefined || inFlightRef.current.has(key)) return;

      let bucket = pendingRef.current.get(locale);
      if (!bucket) {
        bucket = new Set<string>();
        pendingRef.current.set(locale, bucket);
      }
      bucket.add(clean);

      if (!timerRef.current) {
        timerRef.current = setTimeout(() => {
          void flushQueue();
        }, 45);
      }
    },
    [locale, flushQueue],
  );

  const getTranslated = useCallback(
    (rawText: string | null | undefined) => {
      const clean = (rawText || '').trim();
      if (!clean) return '';
      if (!needsBackendTranslation(clean, locale)) return rawText || '';
      const hit = cache[`${locale}:${clean}`];
      return hit || rawText || '';
    },
    [cache, locale],
  );

  const value = useMemo(
    () => ({ getTranslated, requestTranslation }),
    [getTranslated, requestTranslation],
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}

export function useBackendTranslation() {
  return useContext(TranslationContext);
}

export function useTranslatedText(text: string | null | undefined): string {
  const ctx = useBackendTranslation();
  const request = ctx?.requestTranslation;

  useEffect(() => {
    if (request && text) {
      request(text);
    }
  }, [request, text]);

  return ctx ? ctx.getTranslated(text) : text || '';
}
