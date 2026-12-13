export const STYLE_LAYOUTS = ['editorial', 'hero', 'cards', 'split', 'dashboard', 'gallery'] as const;
export type StyleLayout = (typeof STYLE_LAYOUTS)[number];

export interface StyleIdea {
  name: string;
  blurb: string;
  bestFor: string;
  accent: string;
  palette: string[];
  tags: string[];
  layout: StyleLayout;
  fonts?: string;
}

const MAX_IDEAS = 4;

/** Ready-made directions. Used when no AI key is set, and as the server's last resort. */
const LOCAL_BANK: StyleIdea[] = [
  {
    name: 'Swiss grid',
    blurb: 'A tight grid, one hot accent and a lot of type. Orderly and confident.',
    bestFor: 'Agencies, product docs and editorial sites.',
    accent: '#e11d48',
    palette: ['#ffffff', '#f2f2f3', '#111111', '#e11d48'],
    tags: ['agency', 'design', 'grid', 'type', 'studio', 'brand', 'clean', 'modern'],
    layout: 'editorial',
    fonts: 'Inter + Helvetica',
  },
  {
    name: 'Neon synth',
    blurb: 'Midnight blue with pink and cyan glow. Loud and electric.',
    bestFor: 'Music, gaming and night events.',
    accent: '#ec4899',
    palette: ['#0d0221', '#2d0b59', '#ec4899', '#22d3ee'],
    tags: ['music', 'dj', 'game', 'gaming', 'event', 'club', 'neon', 'retro'],
    layout: 'hero',
    fonts: 'Space Grotesk + Orbitron',
  },
  {
    name: 'Pastel candy',
    blurb: 'Soft pink and lilac cards on a near-white page. Sweet and friendly.',
    bestFor: 'Beauty, gifts, candles and party shops.',
    accent: '#f472b6',
    palette: ['#fff9fb', '#ffe4ef', '#a78bfa', '#fbbf24'],
    tags: ['beauty', 'gift', 'candle', 'wedding', 'boutique', 'cute', 'soft', 'kids'],
    layout: 'cards',
    fonts: 'Nunito + Quicksand',
  },
  {
    name: 'Calm mono',
    blurb: 'Black type on white paper, thin rules, nothing extra. Quiet and serious.',
    bestFor: 'Writers, clinics and small consultancies.',
    accent: '#18181b',
    palette: ['#ffffff', '#f4f4f5', '#18181b', '#71717a'],
    tags: ['writing', 'blog', 'clinic', 'therapy', 'minimal', 'calm', 'journal', 'resume'],
    layout: 'editorial',
    fonts: 'Inter + Lora',
  },
  {
    name: 'Vivid gradient',
    blurb: 'Fuchsia flows into violet and blue behind white cards. Bright and new.',
    bestFor: 'Apps, launches and marketing pages.',
    accent: '#c026d3',
    palette: ['#fdf4ff', '#c026d3', '#7c3aed', '#0ea5e9'],
    tags: ['app', 'launch', 'startup', 'marketing', 'colour', 'travel', 'fitness', 'ai'],
    layout: 'hero',
    fonts: 'Sora + Inter',
  },
  {
    name: 'Paper sketch',
    blurb: 'Cream paper, warm ink and a rust accent. Looks drawn by hand.',
    bestFor: 'Craft, printing and small family shops.',
    accent: '#c2410c',
    palette: ['#fdf8ef', '#efe3cf', '#3f3a34', '#c2410c'],
    tags: ['craft', 'handmade', 'artist', 'printing', 'card', 'cozy', 'vintage', 'bakery'],
    layout: 'split',
    fonts: 'Caveat + Work Sans',
  },
  {
    name: 'Cinema noir',
    blurb: 'Black stage, wide photos and one deep red light. Dramatic and still.',
    bestFor: 'Photographers, film studios and portfolios.',
    accent: '#b91c1c',
    palette: ['#0a0a0a', '#1c1c1c', '#f5f5f4', '#b91c1c'],
    tags: ['photo', 'photography', 'film', 'portfolio', 'video', 'studio', 'dark', 'noir'],
    layout: 'gallery',
    fonts: 'Playfair Display + Inter',
  },
  {
    name: 'Terminal green',
    blurb: 'Black panels, green text and small charts. Sharp and technical.',
    bestFor: 'Developer tools, servers and security work.',
    accent: '#22c55e',
    palette: ['#04120b', '#0b1f14', '#22c55e', '#a3e635'],
    tags: ['developer', 'code', 'server', 'api', 'security', 'dashboard', 'linux', 'data'],
    layout: 'dashboard',
    fonts: 'JetBrains Mono + Inter',
  },
  {
    name: 'Ocean calm',
    blurb: 'White space, deep teal text and a soft sea accent. Steady and clean.',
    bestFor: 'Travel, hotels and health services.',
    accent: '#0d9488',
    palette: ['#f8fafc', '#ccfbf1', '#0f172a', '#0d9488'],
    tags: ['travel', 'hotel', 'health', 'clinic', 'booking', 'calm', 'clean', 'tour'],
    layout: 'split',
    fonts: 'Manrope + Inter',
  },
  {
    name: 'Sunrise warm',
    blurb: 'Amber and orange blocks on warm white. Open and cheerful.',
    bestFor: 'Food, learning and community groups.',
    accent: '#ea580c',
    palette: ['#fffbeb', '#fde68a', '#1c1917', '#ea580c'],
    tags: ['food', 'cafe', 'school', 'tuition', 'community', 'sun', 'warm', 'delivery'],
    layout: 'cards',
    fonts: 'Poppins + Inter',
  },
  {
    name: 'Violet studio',
    blurb: 'Soft violet panels, round cards and quiet depth. Modern and kind.',
    bestFor: 'Startups, wellness apps and creators.',
    accent: '#7c3aed',
    palette: ['#f5f3ff', '#ddd6fe', '#1e1b4b', '#7c3aed'],
    tags: ['startup', 'app', 'wellness', 'yoga', 'creator', 'saas', 'modern', 'soft'],
    layout: 'cards',
    fonts: 'Plus Jakarta Sans + Inter',
  },
  {
    name: 'Field green',
    blurb: 'Sage and soil tones on cream, with roomy cards. Natural and honest.',
    bestFor: 'Farms, organic shops and garden services.',
    accent: '#4d7c0f',
    palette: ['#fbfdf7', '#e6f0d4', '#1a2e05', '#4d7c0f'],
    tags: ['farm', 'organic', 'garden', 'nature', 'flower', 'eco', 'food', 'healthy'],
    layout: 'gallery',
    fonts: 'Fraunces + Inter',
  },
];

/** Local ideas that are not in the avoid list. Each call steps through the bank, so refresh gives new ones. */
export function localStyleIdeas(exclude: string[] = [], count = MAX_IDEAS): StyleIdea[] {
  const taken = new Set(exclude.map((name) => name.trim().toLowerCase()));
  return LOCAL_BANK.filter((idea) => !taken.has(idea.name.toLowerCase())).slice(0, count);
}
