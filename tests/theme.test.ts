import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getStoredTheme,
  resolveTheme,
  subscribeToDeviceTheme,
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

describe('Dark and light theme support', () => {
  it('follows prefers-color-scheme by default when no manual choice is stored', () => {
    const darkWin: ThemeWindowLike = {
      localStorage: createMockStorage(),
      matchMedia: () => ({ matches: true }),
    };
    const lightWin: ThemeWindowLike = {
      localStorage: createMockStorage(),
      matchMedia: () => ({ matches: false }),
    };

    expect(getStoredTheme(darkWin.localStorage)).toBeNull();
    expect(resolveTheme(darkWin)).toBe('dark');
    expect(resolveTheme(lightWin)).toBe('light');
  });

  it('persists manual toggle in localStorage and overrides device preference', () => {
    const storage = createMockStorage();
    const doc = createMockDocument();
    const win: ThemeWindowLike = {
      localStorage: storage,
      matchMedia: () => ({ matches: true }),
    };

    expect(resolveTheme(win)).toBe('dark');
    applyThemeToDocument('dark', doc);
    expect(doc.hasDarkClass()).toBe(true);
    expect(doc.documentElement!.style.colorScheme).toBe('dark');

    const toggled = toggleTheme('dark', win, doc);
    expect(toggled).toBe('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(resolveTheme(win)).toBe('light');
    expect(doc.hasDarkClass()).toBe(false);
    expect(doc.documentElement!.style.colorScheme).toBe('light');
  });

  it('updates live on OS theme change only while following device', () => {
    const listeners = new Set<(ev: { matches: boolean }) => void>();
    const emit = (matches: boolean) => {
      for (const fn of listeners) fn({ matches });
    };
    const storage = createMockStorage();
    const doc = createMockDocument();
    const win: ThemeWindowLike = {
      localStorage: storage,
      matchMedia: () => ({
        matches: false,
        addEventListener: (_type, fn) => {
          listeners.add(fn);
        },
        removeEventListener: (_type, fn) => {
          listeners.delete(fn);
        },
      }),
    };

    const onUpdate = vi.fn();
    const unsub = subscribeToDeviceTheme(onUpdate, win, doc);

    emit(true);
    expect(onUpdate).toHaveBeenCalledWith('dark');
    expect(doc.hasDarkClass()).toBe(true);

    // Once manual choice is set, device change must not overwrite it
    toggleTheme('dark', win, doc);
    onUpdate.mockClear();
    emit(true);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(doc.hasDarkClass()).toBe(false);

    unsub();
    expect(listeners.size).toBe(0);
  });

  it('sets theme before first paint in index.html and exposes a 44px+ header toggle in App.tsx', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain(THEME_STORAGE_KEY);
    expect(html).toContain('prefers-color-scheme: dark');
    expect(html.indexOf(THEME_STORAGE_KEY)).toBeLessThan(html.indexOf('/src/main.tsx'));

    const app = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(app).toContain('min-h-[44px] min-w-[44px]');
    expect(app).toContain('data-theme-toggle');
  });
});
