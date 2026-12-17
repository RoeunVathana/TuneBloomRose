import { describe, expect, it } from 'vitest';
import { translate, translations, type TranslationKey } from './i18n';

describe('i18n Khmer and English translations', () => {
  it('provides non-empty translations for every key in both English and Khmer', () => {
    const keys = Object.keys(translations.en) as TranslationKey[];
    expect(keys.length).toBeGreaterThan(20);

    for (const key of keys) {
      expect(translate('en', key).trim().length).toBeGreaterThan(0);
      expect(translate('km', key).trim().length).toBeGreaterThan(0);
    }
  });

  it('returns Khmer text when locale is km', () => {
    expect(translate('km', 'navHome')).toBe('ទំព័រដើម');
    expect(translate('en', 'navHome')).toBe('Home');
  });
});
