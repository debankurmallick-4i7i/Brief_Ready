import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';

const CRITICAL_SHELL_CSS = `
@layer base {
  *, ::before, ::after { box-sizing: border-box; }
  html { line-height: 1.5; -webkit-text-size-adjust: 100%; }
  body {
    margin: 0;
    background-color: #f4f4f5;
    color: #18181b;
    font-family: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Noto Sans Bengali", "Noto Sans Devanagari", sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  html.dark body {
    background-color: #09090b;
    color: #f4f4f5;
  }
  h1 { margin: 0; font-size: inherit; font-weight: inherit; }
  img, svg { display: block; vertical-align: middle; }
  button {
    font: inherit;
    color: inherit;
    margin: 0;
    padding: 0;
    border: 0;
    background-color: transparent;
  }
}
@layer utilities {
  .relative { position: relative; }
  .absolute { position: absolute; }
  .inset-0 { inset: 0; }
  .z-10 { z-index: 10; }
  .min-h-screen { min-height: 100vh; }
  .overflow-x-hidden { overflow-x: hidden; }
  .mx-auto { margin-inline: auto; }
  .max-w-7xl { max-width: 80rem; }
  .px-4 { padding-inline: 1rem; }
  .py-6 { padding-block: 1.5rem; }
  .cursor-pointer { cursor: pointer; }
  @media (min-width: 40rem) {
    .sm\\:px-6 { padding-inline: 1.5rem; }
    .sm\\:py-8 { padding-block: 2rem; }
  }
  @media (min-width: 64rem) {
    .lg\\:px-8 { padding-inline: 2rem; }
  }
}
:root { color-scheme: light; }
`;

function extractCriticalCss(cssSource: string): string {
  const blocks: string[] = [];
  const pattern = /\/\*\s*critical:start\s*\*\/([\s\S]*?)\/\*\s*critical:end\s*\*\//g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(cssSource)) !== null) {
    blocks.push(match[1]);
  }
  return `${CRITICAL_SHELL_CSS}\n${blocks.join('\n')}`;
}

/**
 * Build-time plugin that inlines the critical CSS for .app-canvas and the intro screen
 * into index.html, and defers the full stylesheet so first paint does not block on it.
 */
export function criticalCssPlugin(): Plugin {
  let rootDir = process.cwd();
  return {
    name: 'briefready-critical-css',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const cssSource = readFileSync(resolve(rootDir, 'src/index.css'), 'utf8');
        const rawCritical = extractCriticalCss(cssSource);
        const { code: minified } = await transform(rawCritical, { loader: 'css', minify: true });

        const styleLinkRe = /<link\s+rel="stylesheet"([^>]*)href="(\/assets\/[^"]+)"([^>]*)>/g;
        let inlined = false;
        const nextHtml = html.replace(styleLinkRe, (_full, before: string, href: string, after: string) => {
          const styleTag = inlined ? '' : `<style>${minified.trim()}</style>\n    `;
          inlined = true;
          return `${styleTag}<link rel="stylesheet"${before}href="${href}"${after} media="print" onload="this.media='all'">\n    <noscript><link rel="stylesheet"${before}href="${href}"${after}></noscript>`;
        });

        return nextHtml;
      },
    },
  };
}
