/**
 * The style catalog. A base set of UI style mockups, each with the words that
 * point to it, plus AI-made styles that the client adds with "Refresh with AI".
 * The app reads the client's details and ranks the styles for them.
 */

import type { StyleIdea, StyleLayout } from '../../shared/styleIdeas';

export type { StyleLayout };

export type StyleSource = 'catalog' | 'ai';

export interface StylePick {
  id: string;
  name: string;
  blurb: string;
  bestFor: string;
  /** A photo mockup. Styles without one are drawn in code from the palette. */
  image?: string;
  accent: string;
  palette: string[];
  tags: string[];
  layout: StyleLayout;
  fonts?: string;
  source: StyleSource;
}

export const STYLE_CATALOG: StylePick[] = [
  {
    id: 'editorial',
    name: 'Minimal editorial',
    blurb: 'White space, a large headline and thin rules. Calm and serious.',
    bestFor: 'Portfolios, studios, articles and agencies.',
    image: '/styles/editorial.jpg',
    accent: '#0f172a',
    palette: ['#ffffff', '#f5f5f4', '#0f172a', '#a8a29e'],
    tags: ['portfolio', 'blog', 'magazine', 'article', 'editorial', 'studio', 'agency', 'photographer', 'architect', 'minimal', 'simple', 'clean', 'write', 'writes', 'writing', 'resume', 'cv'],
    layout: 'editorial',
    fonts: 'Inter + Playfair Display',
    source: 'catalog',
  },
  {
    id: 'brutalist',
    name: 'Bold brutalist',
    blurb: 'Heavy type, thick black lines and bright blocks. Loud and clear.',
    bestFor: 'Streetwear, music, events and strong brands.',
    image: '/styles/brutalist.jpg',
    accent: '#eab308',
    palette: ['#fafaf9', '#eab308', '#0a0a0a', '#f97316'],
    tags: ['bold', 'loud', 'strong', 'streetwear', 'sneaker', 'music', 'band', 'event', 'poster', 'brand', 'branding', 'impact', 'graffiti', 'sport', 'gym', 'fitness', 'energy'],
    layout: 'hero',
    fonts: 'Archivo Black + Inter',
    source: 'catalog',
  },
  {
    id: 'glass',
    name: 'Soft glass',
    blurb: 'Frosted cards over a soft gradient. Modern and light.',
    bestFor: 'Startups, product pages and new mobile apps.',
    image: '/styles/glass.jpg',
    accent: '#8b5cf6',
    palette: ['#eef2ff', '#c7d2fe', '#8b5cf6', '#22d3ee'],
    tags: ['startup', 'modern', 'product', 'app', 'mobile app', 'landing', 'gradient', 'glass', 'ai', 'saas', 'platform', 'launch', 'futuristic'],
    layout: 'cards',
    fonts: 'Plus Jakarta Sans + Inter',
    source: 'catalog',
  },
  {
    id: 'dark',
    name: 'Dark tech',
    blurb: 'Near-black panels with violet and cyan light. Sharp and technical.',
    bestFor: 'Developer tools, data, security and gaming.',
    image: '/styles/dark.jpg',
    accent: '#22d3ee',
    palette: ['#0b1020', '#1e1b4b', '#8b5cf6', '#22d3ee'],
    tags: ['tech', 'developer', 'code', 'coding', 'data', 'security', 'crypto', 'gaming', 'game', 'cyber', 'dark', 'neon', 'server', 'api', 'analytics', 'ai'],
    layout: 'dashboard',
    fonts: 'Space Grotesk + JetBrains Mono',
    source: 'catalog',
  },
  {
    id: 'organic',
    name: 'Warm organic',
    blurb: 'Cream, sage and terracotta with soft rounded cards. Friendly and calm.',
    bestFor: 'Bakeries, cafes, wellness and handmade goods.',
    image: '/styles/organic.jpg',
    accent: '#84a98c',
    palette: ['#fdfaf5', '#e9edc9', '#84a98c', '#c98474'],
    tags: ['bakery', 'cake', 'cafe', 'café', 'coffee', 'restaurant', 'food', 'menu', 'order', 'organic', 'farm', 'yoga', 'wellness', 'spa', 'beauty', 'tea', 'handmade', 'natural', 'flowers', 'florist', 'school', 'tuition', 'classes'],
    layout: 'cards',
    fonts: 'Fraunces + Inter',
    source: 'catalog',
  },
  {
    id: 'playful',
    name: 'Playful colour',
    blurb: 'Bright coral, mint and yellow shapes with big rounded buttons.',
    bestFor: 'Kids, classes, community apps and quizzes.',
    image: '/styles/playful.jpg',
    accent: '#f97362',
    palette: ['#fff7ed', '#f97362', '#5eead4', '#fde68a'],
    tags: ['kids', 'children', 'school', 'tuition', 'game', 'quiz', 'fun', 'colourful', 'colorful', 'community', 'social', 'club', 'birthday', 'delivery', 'toy', 'learn', 'learning'],
    layout: 'hero',
    fonts: 'Nunito + Quicksand',
    source: 'catalog',
  },
  {
    id: 'luxury',
    name: 'Luxury dark',
    blurb: 'Deep charcoal, thin gold lines and a wide serif headline.',
    bestFor: 'Fashion, jewellery, hotels and high-end property.',
    image: '/styles/luxury.jpg',
    accent: '#c9a227',
    palette: ['#111111', '#1f1f1f', '#c9a227', '#f5f0e6'],
    tags: ['luxury', 'premium', 'expensive', 'high-end', 'fashion', 'jewellery', 'jewelry', 'hotel', 'wedding', 'real estate', 'property', 'interior', 'gold', 'boutique', 'salon', 'clinic'],
    layout: 'gallery',
    fonts: 'Cormorant Garamond + Inter',
    source: 'catalog',
  },
  {
    id: 'saas',
    name: 'Clean SaaS',
    blurb: 'A light dashboard with a side rail, white cards and small charts.',
    bestFor: 'Admin panels, booking tools and business apps.',
    image: '/styles/saas.jpg',
    accent: '#4f46e5',
    palette: ['#f8fafc', '#ffffff', '#4f46e5', '#94a3b8'],
    tags: ['dashboard', 'admin', 'panel', 'analytics', 'crm', 'erp', 'tool', 'invoice', 'booking', 'manage', 'management', 'report', 'reports', 'business', 'inventory', 'billing', 'subscription', 'students', 'attendance'],
    layout: 'dashboard',
    fonts: 'Inter + Manrope',
    source: 'catalog',
  },
  {
    id: 'swiss',
    name: 'Swiss grid',
    blurb: 'A tight grid, one hot accent and a lot of type. Orderly and confident.',
    bestFor: 'Agencies, product docs and editorial sites.',
    accent: '#e11d48',
    palette: ['#ffffff', '#f2f2f3', '#111111', '#e11d48'],
    tags: ['agency', 'design', 'grid', 'type', 'typography', 'studio', 'brand', 'structured', 'print', 'poster', 'system'],
    layout: 'editorial',
    fonts: 'Inter + Helvetica',
    source: 'catalog',
  },
  {
    id: 'synth',
    name: 'Neon synth',
    blurb: 'Midnight blue with pink and cyan glow. Loud and electric.',
    bestFor: 'Music, gaming and night events.',
    accent: '#ec4899',
    palette: ['#0d0221', '#2d0b59', '#ec4899', '#22d3ee'],
    tags: ['music', 'dj', 'band', 'game', 'gaming', 'event', 'club', 'night', 'neon', 'synth', 'retro'],
    layout: 'hero',
    fonts: 'Space Grotesk + Orbitron',
    source: 'catalog',
  },
  {
    id: 'pastel',
    name: 'Pastel candy',
    blurb: 'Soft pink and lilac cards on a near-white page. Sweet and friendly.',
    bestFor: 'Beauty, gifts, candles and party shops.',
    accent: '#f472b6',
    palette: ['#fff9fb', '#ffe4ef', '#a78bfa', '#fbbf24'],
    tags: ['beauty', 'gift', 'candle', 'wedding', 'baby', 'boutique', 'stationery', 'cute', 'soft', 'pastel', 'kids'],
    layout: 'cards',
    fonts: 'Nunito + Quicksand',
    source: 'catalog',
  },
  {
    id: 'mono',
    name: 'Calm mono',
    blurb: 'Black type on white paper, thin rules, nothing extra. Quiet and serious.',
    bestFor: 'Writers, clinics and small consultancies.',
    accent: '#18181b',
    palette: ['#ffffff', '#f4f4f5', '#18181b', '#71717a'],
    tags: ['writing', 'blog', 'journal', 'clinic', 'therapy', 'minimal', 'calm', 'mono', 'monochrome', 'resume', 'press'],
    layout: 'editorial',
    fonts: 'Inter + Lora',
    source: 'catalog',
  },
  {
    id: 'gradient',
    name: 'Vivid gradient',
    blurb: 'Fuchsia flows into violet and blue behind white cards. Bright and new.',
    bestFor: 'Apps, launches and marketing pages.',
    accent: '#c026d3',
    palette: ['#fdf4ff', '#c026d3', '#7c3aed', '#0ea5e9'],
    tags: ['app', 'launch', 'startup', 'marketing', 'creative', 'colour', 'color', 'travel', 'fitness', 'gradient', 'vivid'],
    layout: 'hero',
    fonts: 'Sora + Inter',
    source: 'catalog',
  },
  {
    id: 'paper',
    name: 'Paper sketch',
    blurb: 'Cream paper, warm ink and a rust accent. Looks drawn by hand.',
    bestFor: 'Craft, printing and small family shops.',
    accent: '#c2410c',
    palette: ['#fdf8ef', '#efe3cf', '#3f3a34', '#c2410c'],
    tags: ['craft', 'handmade', 'artist', 'illustration', 'printing', 'card', 'cozy', 'vintage', 'paper', 'sketch', 'diy'],
    layout: 'split',
    fonts: 'Caveat + Work Sans',
    source: 'catalog',
  },
  {
    id: 'noir',
    name: 'Cinema noir',
    blurb: 'Black stage, wide photos and one deep red light. Dramatic and still.',
    bestFor: 'Photographers, film studios and portfolios.',
    accent: '#b91c1c',
    palette: ['#0a0a0a', '#1c1c1c', '#f5f5f4', '#b91c1c'],
    tags: ['photo', 'photography', 'film', 'video', 'portfolio', 'studio', 'director', 'dark', 'noir', 'cinema'],
    layout: 'gallery',
    fonts: 'Playfair Display + Inter',
    source: 'catalog',
  },
  {
    id: 'terminal',
    name: 'Terminal green',
    blurb: 'Black panels, green text and small charts. Sharp and technical.',
    bestFor: 'Developer tools, servers and security work.',
    accent: '#22c55e',
    palette: ['#04120b', '#0b1f14', '#22c55e', '#a3e635'],
    tags: ['developer', 'devops', 'server', 'code', 'api', 'security', 'monitor', 'linux', 'data', 'terminal'],
    layout: 'dashboard',
    fonts: 'JetBrains Mono + Inter',
    source: 'catalog',
  },
];

export interface StyleResult {
  style: StylePick;
  score: number;
  matches: string[];
}

/** Ranks the styles for the client's own words. Ties keep the list order. */
export function recommendStyles(
  text: string,
  limit = Number.POSITIVE_INFINITY,
  styles: StylePick[] = STYLE_CATALOG,
): StyleResult[] {
  const haystack = text.toLowerCase();
  const results = styles.map((style) => {
    const matches = style.tags.filter((tag) => haystack.includes(tag));
    return { style, score: matches.length, matches };
  });

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

export function styleNote(style: StylePick): string {
  return `${style.name}: ${style.blurb} Best for ${style.bestFor} Colours: ${style.palette.join(', ')}.`;
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

/** Turns one AI idea into a style card. The id stays stable for a given name. */
export function ideaToStyle(idea: StyleIdea, taken: Set<string>): StylePick {
  let id = `ai-${slug(idea.name) || 'style'}`;
  let n = 2;
  while (taken.has(id)) id = `ai-${slug(idea.name) || 'style'}-${n++}`;
  taken.add(id);

  return {
    id,
    name: idea.name,
    blurb: idea.blurb,
    bestFor: idea.bestFor,
    accent: idea.accent,
    palette: idea.palette,
    tags: idea.tags,
    layout: idea.layout,
    fonts: idea.fonts,
    source: 'ai',
  };
}
