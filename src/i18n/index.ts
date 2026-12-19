import { en, type Translations } from './en';
import { pt } from './pt';

export { en, pt };
export type { Translations };
export {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  readStoredLocale,
  useI18n,
  useT,
  type I18nContextValue,
  type Locale,
} from './context';
export { I18nProvider } from './I18nProvider';

/** Default static dictionary (Portuguese). Prefer `useT()` / `useI18n()` in React components. */
export const t: Translations = pt;
