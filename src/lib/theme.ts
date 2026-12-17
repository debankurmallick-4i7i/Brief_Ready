export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'briefready:theme';
export const BG_ANIM_STORAGE_KEY = 'briefready:bg-animation';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ThemeWindowLike {
  localStorage?: StorageLike;
}

export interface ThemeDocumentLike {
  documentElement?: {
    classList: { toggle: (token: string, force?: boolean) => boolean | void };
    dataset: Record<string, string | undefined>;
    style: { colorScheme: string };
  };
}

/** Read a saved theme choice (`'light'` or `'dark'`) from localStorage, or null to use the dark default. */
export function getStoredTheme(
  storage: StorageLike | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): ThemeMode | null {
  try {
    const val = storage?.getItem(THEME_STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

/** Resolve active theme: saved override in localStorage first, otherwise dark by default. */
export function resolveTheme(
  win: ThemeWindowLike | undefined = typeof window !== 'undefined' ? window : undefined,
): ThemeMode {
  return getStoredTheme(win?.localStorage) ?? 'dark';
}

/** Apply light or dark class, data-theme attribute, and color-scheme to documentElement. */
export function applyThemeToDocument(
  theme: ThemeMode,
  doc: ThemeDocumentLike | undefined = typeof document !== 'undefined' ? document : undefined,
): void {
  const root = doc?.documentElement;
  if (!root) return;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

/** Persist a manual theme choice and apply it immediately. */
export function setManualTheme(
  theme: ThemeMode,
  win: ThemeWindowLike | undefined = typeof window !== 'undefined' ? window : undefined,
  doc: ThemeDocumentLike | undefined = typeof document !== 'undefined' ? document : undefined,
): ThemeMode {
  try {
    win?.localStorage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore storage write errors */
  }
  applyThemeToDocument(theme, doc);
  return theme;
}

/** Toggle the active theme and remember the user's choice in localStorage. */
export function toggleTheme(
  current: ThemeMode,
  win: ThemeWindowLike | undefined = typeof window !== 'undefined' ? window : undefined,
  doc: ThemeDocumentLike | undefined = typeof document !== 'undefined' ? document : undefined,
): ThemeMode {
  const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
  return setManualTheme(next, win, doc);
}

/** Read remembered dark-background animation toggle (defaults to true). */
export function getAnimationEnabled(
  storage: StorageLike | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): boolean {
  try {
    return storage?.getItem(BG_ANIM_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Persist dark-background animation preference in localStorage. */
export function saveAnimationEnabled(
  enabled: boolean,
  storage: StorageLike | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): void {
  try {
    storage?.setItem(BG_ANIM_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* ignore storage errors */
  }
}
