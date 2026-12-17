import { describe, expect, it } from 'vitest';
import { runAxeAcrossScreens } from '../scripts/run-axe.js';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const c = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Accessibility (axe-core) & WCAG AA contrast', () => {
  it('passes axe-core checks across every screen in both light and dark modes with 0 violations', async () => {
    const results = await runAxeAcrossScreens();
    expect(results).toHaveLength(14); // 7 screens x 2 themes
    for (const r of results) {
      expect(r.violations, `${r.theme} ${r.screen} had axe violations: ${JSON.stringify(r.violations)}`).toEqual([]);
    }
  });

  it('meets WCAG AA 4.5:1 text contrast on primary and muted surface pairs in light and dark modes', () => {
    const pairs: [string, string, string][] = [
      ['light body primary', '#18181b', '#f4f4f5'],
      ['light card primary', '#18181b', '#ffffff'],
      ['light muted on card', '#52525b', '#ffffff'], // zinc-600
      ['light muted on page', '#52525b', '#f4f4f5'], // zinc-600
      ['light muted on tile', '#52525b', '#fafafa'], // zinc-600
      ['light accent button', '#ffffff', '#4f46e5'],
      ['light best-match badge', '#ffffff', '#047857'], // emerald-700
      ['dark body primary', '#f4f4f5', '#09090b'],
      ['dark card primary', '#f4f4f5', '#151518'],
      ['dark muted on card', '#a1a1aa', '#151518'], // zinc-400
      ['dark muted on tile', '#a1a1aa', '#1c1c21'], // zinc-400
      ['dark accent text', '#818cf8', '#151518'],
    ];

    for (const [label, fg, bg] of pairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
