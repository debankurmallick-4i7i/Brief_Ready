import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getStoredTheme,
  resolveTheme,
  toggleTheme,
  type ThemeDocumentLike,
  type ThemeWindowLike,
} from '../src/lib/theme.js';

function createMockStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

function createMockDocument(): ThemeDocumentLike & { hasDarkClass: () => boolean } {
  const classes = new Set<string>();
  const dataset: Record<string, string | undefined> = {};
  const style = { colorScheme: '' };
  return {
    documentElement: {
      classList: {
        toggle: (token: string, force?: boolean) => {
          const add = force ?? !classes.has(token);
          if (add) classes.add(token);
          else classes.delete(token);
          return add;
        },
      },
      dataset,
      style,
    },
    hasDarkClass: () => classes.has('dark'),
  };
}

describe('Dark default theme support', () => {
  it('defaults to dark when no choice is stored regardless of device preference', () => {
    const emptyStorage = createMockStorage();
    const lightDeviceWin = {
      localStorage: emptyStorage,
      matchMedia: () => ({ matches: false }),
    } as ThemeWindowLike;

    expect(getStoredTheme(emptyStorage)).toBeNull();
    expect(resolveTheme(lightDeviceWin)).toBe('dark');
    expect(resolveTheme({})).toBe('dark');
  });

  it('respects saved light or dark choice in localStorage and persists toggle updates', () => {
    const lightWin: ThemeWindowLike = {
      localStorage: createMockStorage({ [THEME_STORAGE_KEY]: 'light' }),
    };
    const darkWin: ThemeWindowLike = {
      localStorage: createMockStorage({ [THEME_STORAGE_KEY]: 'dark' }),
    };
    expect(resolveTheme(lightWin)).toBe('light');
    expect(resolveTheme(darkWin)).toBe('dark');

    const storage = createMockStorage();
    const doc = createMockDocument();
    const win: ThemeWindowLike = { localStorage: storage };

    expect(resolveTheme(win)).toBe('dark');
    applyThemeToDocument('dark', doc);
    expect(doc.hasDarkClass()).toBe(true);
    expect(doc.documentElement!.style.colorScheme).toBe('dark');

    const toLight = toggleTheme('dark', win, doc);
    expect(toLight).toBe('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(resolveTheme(win)).toBe('light');
    expect(doc.hasDarkClass()).toBe(false);
    expect(doc.documentElement!.style.colorScheme).toBe('light');

    const backToDark = toggleTheme('light', win, doc);
    expect(backToDark).toBe('dark');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(resolveTheme(win)).toBe('dark');
    expect(doc.hasDarkClass()).toBe(true);
    expect(doc.documentElement!.style.colorScheme).toBe('dark');
  });

  it('stays dark when localStorage is unavailable or throws', () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const doc = createMockDocument();
    const win: ThemeWindowLike = { localStorage: throwingStorage };

    expect(getStoredTheme(throwingStorage)).toBeNull();
    expect(resolveTheme(win)).toBe('dark');
    expect(resolveTheme(undefined)).toBe('dark');
    expect(() => toggleTheme('dark', win, doc)).not.toThrow();
    expect(doc.hasDarkClass()).toBe(false);
  });

  it('does not subscribe to or react to OS theme changes', () => {
    const addEventListener = vi.fn();
    const win = {
      localStorage: createMockStorage(),
      matchMedia: () => ({
        matches: false,
        addEventListener,
      }),
    } as ThemeWindowLike;

    expect(resolveTheme(win)).toBe('dark');
    expect(addEventListener).not.toHaveBeenCalled();

    const app = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(app).not.toContain('subscribeToDeviceTheme');
    expect(app).toContain('min-h-[44px] min-w-[44px]');
    expect(app).toContain('data-theme-toggle');
  });

  it('defaults html to dark before first paint in index.html without prefers-color-scheme', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<html lang="en" class="dark" data-theme="dark" style="color-scheme: dark">');
    expect(html).toContain(THEME_STORAGE_KEY);
    expect(html).toContain("var dark = saved !== 'light';");
    expect(html).not.toContain('prefers-color-scheme');
    expect(html.indexOf(THEME_STORAGE_KEY)).toBeLessThan(html.indexOf('/src/main.tsx'));
  });
});
