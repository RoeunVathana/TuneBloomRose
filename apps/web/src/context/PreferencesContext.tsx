'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { translate, type Locale, type TranslationKey } from '@/lib/i18n';

export type ThemeMode = 'dark' | 'light';

interface PreferencesContextValue {
  locale: Locale;
  theme: ThemeMode;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  t: (key: TranslationKey) => string;
}

const LOCALE_KEY = 'tbr_locale';
const THEME_KEY = 'tbr_theme';

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');
  const [theme, setThemeState] = useState<ThemeMode>('dark');

  useEffect(() => {
    try {
      const savedLocale = window.localStorage.getItem(LOCALE_KEY);
      if (savedLocale === 'en' || savedLocale === 'km') {
        setLocaleState(savedLocale);
        document.documentElement.lang = savedLocale;
      }
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme);
        document.documentElement.setAttribute('data-theme', savedTheme);
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
      }
    } catch {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOCALE_KEY, next);
      document.documentElement.lang = next;
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'km' : 'en');
  }, [locale, setLocale]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_KEY, next);
      document.documentElement.setAttribute('data-theme', next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);

  return (
    <PreferencesContext.Provider
      value={{ locale, theme, setLocale, toggleLocale, setTheme, toggleTheme, t }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
