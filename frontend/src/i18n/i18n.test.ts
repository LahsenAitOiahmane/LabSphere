import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ar } from './ar';
import {
  dateFormat,
  locale,
  numberFormat,
  resetLangForTests,
  setLang,
  t,
} from './index';

const SRC = join(__dirname, '..');

/** Every French text passed literally to t(…) in the application code. */
export function interfaceTexts(): Map<string, string> {
  const texts = new Map<string, string>();
  const call = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (
        /\.tsx?$/.test(entry.name) &&
        !/\.test\.tsx?$/.test(entry.name) &&
        !path.includes(join('src', 'i18n', 'ar')) &&
        !path.includes(join('src', 'test'))
      ) {
        for (const match of readFileSync(path, 'utf8').matchAll(call)) {
          const text = (match[1] ?? match[2]).replace(/\\(['"\\])/g, '$1');
          texts.set(text, path);
        }
      }
    }
  };
  walk(SRC);
  return texts;
}

afterEach(() => resetLangForTests('fr'));

describe('Arabic dictionary', () => {
  it('translates every interface text', () => {
    const missing = [...interfaceTexts().keys()].filter((text) => !ar[text]);
    expect(missing).toEqual([]);
  });

  it('keeps every placeholder of the French text', () => {
    const placeholders = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const broken = Object.entries(ar).filter(
      ([french, arabic]) =>
        placeholders(french).join() !== placeholders(arabic).join(),
    );
    expect(broken).toEqual([]);
  });

  it('has no entry that the interface no longer uses', () => {
    const used = interfaceTexts();
    expect(Object.keys(ar).filter((text) => !used.has(text))).toEqual([]);
  });
});

describe('t()', () => {
  it('returns French by default and fills placeholders', () => {
    expect(t('Compte {slice}', { slice: 'abc' })).toBe('Compte abc');
    expect(document.documentElement.dir).toBe('ltr');
    expect(locale()).toBe('fr-FR');
  });

  it('switches the page to Arabic, right to left', () => {
    resetLangForTests('ar');
    expect(t('Se déconnecter')).toBe(ar['Se déconnecter']);
    expect(t('Compte {slice}', { slice: 'abc' })).toContain('abc');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(numberFormat({ maximumFractionDigits: 1 }).format(12.5)).toMatch(
      /12[,٫]5/,
    );
    expect(dateFormat({ year: 'numeric' }).format(new Date(2026, 0, 1))).toBe(
      '2026',
    );
  });

  it('remembers the choice and reloads the page', () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload },
    });
    setLang('ar');
    expect(window.localStorage.getItem('labsphere.lang')).toBe('ar');
    expect(reload).toHaveBeenCalledTimes(1);
    setLang('fr');
    expect(window.localStorage.getItem('labsphere.lang')).toBe('fr');
  });
});
