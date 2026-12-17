'use client';

import React from 'react';
import { useTranslatedText } from '@/context/TranslationContext';

interface AutoTextProps {
  text: string | null | undefined;
  fallback?: string;
}

/**
 * Automatically translates dynamic backend text (song titles, bios, descriptions, albums)
 * into real Khmer (or English) via POST /api/translate with PostgreSQL caching.
 */
export function AutoText({ text, fallback = '' }: AutoTextProps) {
  const translated = useTranslatedText(text);
  return <>{translated || fallback}</>;
}
