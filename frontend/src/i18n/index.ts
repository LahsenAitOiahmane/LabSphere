import { ar } from './ar';

/**
 * French / Arabic interface (SCRUM-108).
 *
 * French is the source language: every visible text is written in French in
 * the code and passed to t(). In Arabic, t() looks the French text up in
 * ./ar.ts and the page switches to right-to-left. A unit test checks that every
 * text given to t() has an Arabic entry, so nothing stays untranslated.
 *
 * Placeholders: a text such as "{count} appareil(s)" is filled from the
 * second argument, e.g. { count: 3 }.
 *
 * Changing language reloads the page (the Keycloak session is kept), so texts
 * computed once when a module loads — role names, status labels — are
 * translated too.
 */
export type Lang = 'fr' | 'ar';

export const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'ar', label: 'ع', name: 'العربية' },
];

const KEY = 'labsphere.lang';

function stored(): Lang {
  try {
    return window.localStorage.getItem(KEY) === 'ar' ? 'ar' : 'fr';
  } catch {
    return 'fr';
  }
}

let current: Lang = stored();

function apply(lang: Lang) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

if (typeof document !== 'undefined') apply(current);

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    // Preference only: the interface still switches for this visit.
  }
  apply(lang);
  window.location.reload();
}

type Vars = Record<string, string | number>;

function fill(text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

/** Translates a French interface text into the current language. */
export function t(french: string, vars?: Vars): string {
  const text = current === 'ar' ? (ar[french] ?? french) : french;
  return fill(text, vars);
}

/** Locale for dates and numbers (Western digits in both languages). */
export function locale(): string {
  return current === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR';
}

const formatters = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();

/** Cached Intl.DateTimeFormat for the current language. */
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  const key = `d:${current}:${JSON.stringify(options)}`;
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale(), {
      numberingSystem: 'latn',
      ...options,
    });
    formatters.set(key, format);
  }
  return format as Intl.DateTimeFormat;
}

/** Cached Intl.NumberFormat for the current language. */
export function numberFormat(options: Intl.NumberFormatOptions = {}) {
  const key = `n:${current}:${JSON.stringify(options)}`;
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale(), {
      numberingSystem: 'latn',
      ...options,
    } as Intl.NumberFormatOptions);
    formatters.set(key, format);
  }
  return format as Intl.NumberFormat;
}

/** For tests only: switch language without storage or reload. */
export function resetLangForTests(lang: Lang = 'fr') {
  current = lang;
  apply(lang);
}
