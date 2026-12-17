import type { Item, ProjectType } from './types.js';

export const ESTIMATE_LABEL = 'Estimate, not a requirement' as const;

export const ESTIMATE_ASSUMPTIONS =
  'Planning ranges assume one experienced builder working with settled assets and clear decisions. Actual effort depends on visual complexity, content readiness, and feedback speed.';

export interface EffortRule {
  id: string;
  label: string;
  pattern: RegExp;
  minHours: number;
  maxHours: number;
  /** Documented rationale shown in comments and inspection. */
  notes: string;
}

export interface EffortLineItem {
  id: string;
  label: string;
  minHours: number;
  maxHours: number;
  sourceQuote: string;
  estimateTag: typeof ESTIMATE_LABEL;
}

export interface EffortEstimate {
  label: typeof ESTIMATE_LABEL;
  assumptions: string;
  items: EffortLineItem[];
  totalMinHours: number;
  totalMaxHours: number;
}

/**
 * Transparent, conservative planning ranges (in engineering/design hours) per project type.
 * These are estimates only — NEVER requirements and NEVER written as confirmed facts.
 */
export const EFFORT_RULES: Record<ProjectType, EffortRule[]> = {
  website: [
    {
      id: 'web-multi-page',
      label: 'Multi-page website architecture & pages',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:[4-9]|[1-9]\d|[৪-৯]|[১-৯][\d০-৯]|[4-9]|[४-९]|[१-९][\d०-९])\s*(?:pages?|পাতা|পেজ|पेज|पन्ने)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 14,
      maxHours: 28,
      notes: '4+ distinct pages: IA, layout, responsive templates, QA across pages.',
    },
    {
      id: 'web-base',
      label: 'Core website setup & responsive layout',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:web ?sites?|landing page|single[- ]page|one[- ]page|ওয়েবসাইট|ওয়েবসাইট|ল্যান্ডিং\s*পেজ|वेबसाइट|लैण्डिंग\s*पेज|लैंडिंग\s*पेज)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 8,
      maxHours: 18,
      notes: 'Project scaffolding, responsive layout, SEO basics, and deployment.',
    },
    {
      id: 'web-ordering',
      label: 'Online ordering / cart / payment flow',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:orders?|ordering|checkout|shopping cart|cart|e-?commerce|payment|upi|razorpay|stripe|paypal|অর্ডার|পেমেন্ট|চেকআউট|কার্ট|ই-?কমার্স|ऑर्डर|पेमेंट|चेकआउट|कार्ट|ई-?कॉमर्स|खरीद)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 10,
      maxHours: 24,
      notes: 'Catalog/items, cart/order form, payment or WhatsApp order handoff.',
    },
    {
      id: 'web-contact',
      label: 'Customer contact / inquiry flow',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:contact(?:\s+me|\s+form)?|whats ?app|call|reach\s+us|live chat|যোগাযোগ|হোয়াটসঅ্যাপ|संपर्क|व्हाट्सएप)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 2,
      maxHours: 5,
      notes: 'Contact channel integration, form validation, and spam guard.',
    },
    {
      id: 'web-mobile',
      label: 'Mobile viewport optimisation',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:work\s+on\s+phones|mobile[- ]friendly|responsive|মোবাইল|मोबाइल)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 3,
      maxHours: 6,
      notes: 'Cross-device breakpoints and touch-target QA.',
    },
    {
      id: 'web-accounts-admin',
      label: 'Accounts / dashboard / booking workflow',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:log ?in|accounts?|dashboard|cms|admin|booking|লগইন|ড্যাশবোর্ড|लॉगिन|डैशबोर्ड|बुकिंग)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 8,
      maxHours: 18,
      notes: 'Auth/session handling or stateful booking/admin views.',
    },
  ],
  mobile_app: [
    {
      id: 'app-cross-platform',
      label: 'Cross-platform mobile app (Android & iOS)',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:cross[- ]platform|both platforms|android.*ios|ios.*android|দুই প্ল্যাটফর্ম|अैंड्रॉइड.*आईओएस|दोनों प्लेटफॉर्म)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 24,
      maxHours: 48,
      notes: 'Shared mobile codebase plus store/platform build configuration for both OSes.',
    },
    {
      id: 'app-base',
      label: 'Core mobile app & navigation shell',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:mobile app|android|ios|iphone|app|মোবাইল\s*অ্যাপ|অ্যাপ|অ্যান্ড্রয়েড|আইওএস|मोबाइल\s*ऐप|ऐप|एप्प|एंड्रॉइड)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 16,
      maxHours: 32,
      notes: 'Single-platform base app shell, navigation, and device testing.',
    },
    {
      id: 'app-accounts',
      label: 'User sign-in & accounts',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:log ?in|sign[- ]?in|google sign|accounts?|otp|লগইন|অ্যাকাউন্ট|लॉगिन|अकाउंट)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 6,
      maxHours: 14,
      notes: 'Authentication flow, token storage, and profile state.',
    },
    {
      id: 'app-workflow',
      label: 'Core domain workflow (loyalty / booking / tracking)',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:loyalty|booking|track|medicines|catalog|order|অর্ডার|ऑर्डर|ट्रैक)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 10,
      maxHours: 24,
      notes: 'Domain screens, local/API state, and edge-case handling.',
    },
  ],
  software_api: [
    {
      id: 'api-base',
      label: 'Core backend service / API / script',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:api|backend|script|bot|software|automation|database|dashboard|সফটওয়্যার|ড্যাশবোর্ড|बॉट|सॉफ्टवेयर)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 10,
      maxHours: 24,
      notes: 'Endpoint/CLI implementation, input validation, error handling, tests.',
    },
    {
      id: 'api-integrations',
      label: 'External API / data format integrations',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:integrat\w+|csv|json|slack|google sheets|stripe|webhook|ইন্টিগ্রেশন|इंटीग्रेशन)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 6,
      maxHours: 16,
      notes: 'Connector auth, retries, schema mapping, and integration tests.',
    },
    {
      id: 'api-deploy',
      label: 'Cloud deployment & environment setup',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:aws|vercel|docker|deploy\w*|server|cloud|সার্ভার|सर्वर)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 4,
      maxHours: 10,
      notes: 'Container/hosting config, env secrets, and smoke verification.',
    },
  ],
  design: [
    {
      id: 'design-logo',
      label: 'Logo & brand identity concepts',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:logo|brand(?:ing| guide)?|লোগো|ব্র্যান্ডিং|लोगो|ब्रांडिंग)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 6,
      maxHours: 16,
      notes: 'Concept exploration, vector refinement, colour/type specs.',
    },
    {
      id: 'design-collateral',
      label: 'Print / banner / poster deliverables',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:flyer|poster|banner|png|pdf|svg|print|a[3-5]|পোস্টার|ব্যানার|ডিজাইন|पोस्टर|बैनर|डिज़ाइन)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 4,
      maxHours: 12,
      notes: 'Print-ready or multi-size digital layouts and asset exports.',
    },
    {
      id: 'design-revisions',
      label: 'Structured revision rounds',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:revisions?|rounds?|পরিবর্তন|বদল|बदलाव|रिवीजन)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 2,
      maxHours: 6,
      notes: 'Feedback incorporation and final asset packaging.',
    },
  ],
  marketing: [
    {
      id: 'mkt-campaign',
      label: 'Campaign setup & channel launch',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:marketing|campaign|ads?|social media|facebook|instagram|linkedin|youtube|মার্কেটিং|বিজ্ঞাপন|প্রচার|मार्केटिंग|विज्ञापन|प्रचार)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 6,
      maxHours: 16,
      notes: 'Audience setup, ad/post creatives, tracking pixels, launch checks.',
    },
    {
      id: 'mkt-seo',
      label: 'SEO audit & on-page optimization',
      pattern: /(?<![\p{L}\p{M}\p{N}])(?:seo|analytics)(?![\p{L}\p{M}\p{N}])/iu,
      minHours: 6,
      maxHours: 14,
      notes: 'Keyword mapping, metadata, indexing checks, reporting setup.',
    },
  ],
  generic: [
    {
      id: 'gen-core',
      label: 'Core confirmed deliverable',
      pattern: /[\p{L}\p{M}\p{N}]{3,}/u,
      minHours: 8,
      maxHours: 20,
      notes: 'Baseline planning estimate when specialized project category is open.',
    },
  ],
};

/**
 * Compute rough planning effort ranges ONLY from confirmed deliverables/features.
 * Unclear, vague, or missing items are never included; results are strictly labelled as estimates.
 */
export function estimateEffort(projectType: ProjectType, confirmed: readonly Item[]): EffortEstimate {
  const confirmedOnly = confirmed.filter(
    (i) =>
      i.label === 'confirmed' &&
      i.category !== 'budget' &&
      i.category !== 'deadline' &&
      !(i.category === 'constraint' && /^excluded:/i.test(i.claim.trim())),
  );
  if (confirmedOnly.length === 0) {
    return {
      label: ESTIMATE_LABEL,
      assumptions: ESTIMATE_ASSUMPTIONS,
      items: [],
      totalMinHours: 0,
      totalMaxHours: 0,
    };
  }

  const rules = EFFORT_RULES[projectType] ?? EFFORT_RULES.generic;
  const matched = new Map<string, EffortLineItem>();

  for (const item of confirmedOnly) {
    const sourceText = `${item.quote ?? ''} ${item.claim}`.normalize('NFC');
    for (const rule of rules) {
      if (matched.has(rule.id)) continue;
      // Only let web-base apply if web-multi-page hasn't already covered the base site build.
      if (rule.id === 'web-base' && matched.has('web-multi-page')) continue;
      if (rule.id === 'app-base' && matched.has('app-cross-platform')) continue;

      if (rule.pattern.test(sourceText)) {
        if (rule.id === 'web-multi-page') matched.delete('web-base');
        if (rule.id === 'app-cross-platform') matched.delete('app-base');
        matched.set(rule.id, {
          id: rule.id,
          label: rule.label,
          minHours: rule.minHours,
          maxHours: rule.maxHours,
          sourceQuote: item.quote ?? item.claim,
          estimateTag: ESTIMATE_LABEL,
        });
      }
    }
  }

  // Fallback generic item if confirmed requirements exist but none matched specialized patterns.
  if (matched.size === 0) {
    const first = confirmedOnly[0];
    matched.set('confirmed-scope-base', {
      id: 'confirmed-scope-base',
      label: 'Confirmed project scope baseline',
      minHours: 8,
      maxHours: 18,
      sourceQuote: first.quote ?? first.claim,
      estimateTag: ESTIMATE_LABEL,
    });
  }

  const items = [...matched.values()];
  const totalMinHours = items.reduce((sum, i) => sum + i.minHours, 0);
  const totalMaxHours = items.reduce((sum, i) => sum + i.maxHours, 0);

  return {
    label: ESTIMATE_LABEL,
    assumptions: ESTIMATE_ASSUMPTIONS,
    items,
    totalMinHours,
    totalMaxHours,
  };
}
