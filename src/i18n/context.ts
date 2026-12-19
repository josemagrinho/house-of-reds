import { createContext, useContext } from 'react';
import { en, type Translations } from './en';
import { pt } from './pt';

export type Locale = 'pt' | 'en';

export const DEFAULT_LOCALE: Locale = 'pt';
export const LOCALE_STORAGE_KEY = 'hor_locale';

export const DICTIONARIES: Record<Locale, Translations> = {
  pt,
  en,
};

export function readStoredLocale(): Locale {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === 'en' || raw === 'pt') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_LOCALE;
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: Translations;
}

export const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  toggleLocale: () => {},
  t: DICTIONARIES[DEFAULT_LOCALE],
});

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function useT(): Translations {
  return useContext(I18nContext).t;
}
