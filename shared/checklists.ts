import type { Decision, ProjectType } from './types.js';

// Unicode word-boundary helpers (JS `\b` does not work for Bengali/Devanagari scripts).
const LB = '(?<![\\p{L}\\p{M}\\p{N}])';
const RB = '(?![\\p{L}\\p{M}\\p{N}])';
const u = (pattern: string) => new RegExp(pattern, 'iu');

// NEEDS NATIVE REVIEW: Bengali and Hindi month, timeframe, and deadline cues.
const DATE_WORDS = u(
  `${LB}(?:` +
    `[\\d০-৯०-९]{1,2}[\\/-][\\d০-৯०-९]{1,2}(?:[\\/-][\\d০-৯०-९]{2,4})?` +
    `|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+\\d{1,2}` +
    `|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*` +
    `|deadline|within\\s+\\d+\\s*(?:day|week|month)s?|in\\s+\\d+\\s*(?:day|week|month)s?` +
    `|by\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|end of)` +
    `|[\\d০-৯]{1,2}\\s*(?:জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)` +
    `|[\\d०-९]{1,2}\\s*(?:जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)` +
    `|[\\d০-৯]+\\s*(?:দিনে?|সপ্তাহে?|মাসে?)(?:র\\s+মধ্যে|\\s+মধ্যে)?` +
    `|[\\d०-९]+\\s*(?:दिन|दिनों|सप्ताह|हफ्ते|हफ़्ते|हफ्तों|महीने|महीनों)\\s*(?:में|के\\s+अंदर)?` +
    `|(?:সোম|মঙ্গল|বুধ|বৃহস্পতি|শুক্র|শনি|রবি)বারের\\s+মধ্যে|আগামীকাল|আগামী\\s+সপ্তাহে` +
    `|(?:सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार)\\s+तक|अगले\\s+हफ्ते` +
    `)${RB}`,
);

/** Decisions every project needs settled, whatever it is. */
const COMMON: Decision[] = [
  {
    id: 'deadline',
    label: 'Deadline',
    weight: 4,
    pattern: DATE_WORDS,
    question: 'What exact date does this need to be ready by?',
  },
  {
    id: 'done',
    label: 'Definition of done',
    weight: 4,
    // NEEDS NATIVE REVIEW: Bengali/Hindi acceptance cues.
    pattern: u(
      `${LB}(?:done when|complete when|acceptance|sign[- ]?off|approved? by|ready when|success (?:is|means)|কাজ শেষ|সম্পন্ন হবে|অনুমোদন|অ্যাপ্রুভ|डन होगा|पूरा माना जाएगा|मंजूरी|अप्रूवल|साइन ऑफ)${RB}`,
    ),
    question: 'How will we both know the work is finished and accepted?',
  },
  {
    id: 'budget',
    label: 'Budget',
    weight: 3,
    // NEEDS NATIVE REVIEW: Numeric budget patterns across currency symbols and Bengali/Hindi units.
    pattern: u(
      `(?:₹|\\$|€|£|${LB}(?:rs\\.?|inr|usd)\\s*[\\d০-৯०-९]` +
        `|${LB}[\\d০-৯०-९][\\d০-৯०-९,.]*\\s*(?:k|lakh|lakhs|lac|crore|usd|inr|rupees|dollars|টাকা|রুপি|রুপী|হাজার|লাখ|লক্ষ|কোটি|रुपये|रुपए|हज़ार|हजार|लाख|करोड़)${RB}` +
        `|${LB}(?:budget|বাজেট|बजट)\\s*(?:is|of|:|=|হলো|হল|হবে|है)?\\s*(?:around\\s+|আনুমানিক\\s+|প্রায়\\s+|लगभग\\s+)?(?:₹|\\$|€|£)?\\s*[\\d০-৯०-९][\\d০-৯०-९,.]*)`,
    ),
    question: 'What is your budget, as a number or a range?',
  },
  {
    id: 'content_owner',
    label: 'Who provides the content',
    weight: 3,
    deliverable: true,
    // NEEDS NATIVE REVIEW: Bengali/Hindi content ownership cues.
    pattern: u(
      `${LB}(?:(?:i|we)\\s*(?:will|'ll|can|shall)?\\s*(?:provide|supply|send|write|share)|you\\s+(?:write|provide)|already have\\s+(?:the\\s+)?(?:content|text|logo|images?|copy)|(?:আমি|আমরা)[^.!?\n\u0964\u0965]{0,25}(?:দেব|দেবো|পাঠাব|পাঠাবো|লিখব|লিখবো)|আগে থেকেই আছে|(?:मैं|हम)[^.!?\n\u0964\u0965]{0,25}(?:देंगे|दूंगा|दूंगी|भेजेंगे|भेजूंगा|लिखेंगे)|पहले से है)${RB}`,
    ),
    question: 'Who will write and supply the text, images and logo?',
  },
];

// NEEDS NATIVE REVIEW: Per-type checklists with Unicode-boundary Bengali/Hindi wording.
const BY_TYPE: Record<ProjectType, Decision[]> = {
  website: [
    {
      id: 'pages',
      label: 'Page count and names',
      weight: 4,
      deliverable: true,
      pattern: u(
        `${LB}(?:[\\d০-৯०-९]+\\s*(?:pages?|পাতা|পেজ|पेज|पन्ने)|home\\s?page|about (?:us )?page|pricing page|single[- ]page|one[- ]page|হোম\\s*পেজ|হোমপেজ|সিঙ্গল পেজ|এক পাতার|होम\\s*पेज|होमपेज|सिंगल पेज)${RB}`,
      ),
      question: 'How many pages, and what is on each?',
    },
    {
      id: 'contact_method',
      label: 'Contact method',
      weight: 3,
      deliverable: true,
      pattern: u(
        `${LB}(?:contact form|e-?mail|phone|whats ?app|call|live chat|dm|কন্টাক্ট ফর্ম|যোগাযোগ ফর্ম|ই-?মেইল|ফোন|হোয়?াটসঅ্যাপ|কল|লাইভ চ্যাট|संपर्क फॉर्म|कॉन्टैक्ट फॉर्म|ई-?मेल|फोन|फ़ोन|व्हाट्सऐ?प|व्हाट्सएप|कॉल|लाइव चैट)${RB}`,
      ),
      question: 'How should customers reach you: form, phone, email or chat?',
    },
    {
      id: 'ordering_method',
      label: 'Ordering method',
      weight: 3,
      deliverable: true,
      pattern: u(
        `${LB}(?:order form|checkout|shopping cart|cart|online payment|upi|stripe|razorpay|paypal|cash on delivery|whats ?app|(?:by|via|on|over)\\s+(?:phone|call|e-?mail)|phone\\s+orders?|অর্ডার ফর্ম|চেকআউট|কার্ট|অনলাইন পেমেন্ট|পেমেন্ট|ইউপিআই|ক্যাশ অন ডেলিভারি|হোয়?াটসঅ্যাপ|ऑर्डर फॉर्म|चेकआउट|कार्ट|ऑनलाइन पेमेंट|पेमेंट|यूपीआई|कैश ऑन डिलीवरी|व्हाट्सऐ?प|व्हाट्सएप|फोन पर ऑर्डर)${RB}`,
      ),
      question: 'How should customers place an order: phone, WhatsApp, a form, or online payment?',
    },
    {
      id: 'style',
      label: 'Visual style references',
      weight: 2,
      pattern: u(
        `${LB}(?:colou?r|brand (?:guide|colou?rs)|logo|figma|palette|font|like\\s+\\S+\\.(?:com|in|io)|রং|রঙ|লোগো|ফন্ট|ব্র্যান্ড গাইড|रंग|लोगो|फ़ॉन्ट|फॉन्ट|ब्रांड गाइड)${RB}`,
      ),
      question: 'Can you share two or three examples of the look you mean?',
    },
    {
      id: 'domain_hosting',
      label: 'Domain and hosting',
      weight: 2,
      pattern: u(
        `${LB}(?:domain|hosting|hosted|\\S+\\.(?:com|in|io|org)|ডোমেইন|হোস্টিং|হোস্ট|डोमेन|होस्टिंग)${RB}`,
      ),
      question: 'Do you already have a domain and hosting, or do you need them set up?',
    },
  ],
  mobile_app: [
    {
      id: 'platforms',
      label: 'Platforms',
      weight: 4,
      deliverable: true,
      pattern: u(
        `${LB}(?:android|ios|iphone|both platforms|cross[- ]platform|অ্যান্ড্রয়েড|আইওএস|আইফোন|দুই প্ল্যাটফর্ম|एंड्रॉइड|एंड्रॉयड|आईओएस|आईफोन|दोनों प्लेटफॉर्म)${RB}`,
      ),
      question: 'Android, iPhone or both?',
    },
    {
      id: 'screens',
      label: 'Screens and flows',
      weight: 4,
      deliverable: true,
      pattern: u(
        `${LB}(?:[\\d০-৯०-९]+\\s*(?:screens?|স্ক্রিন|স্ক্রীন|स्क्रीन)|home screen|flow|wireframes?|হোম স্ক্রিন|ফ্লো|होम स्क्रीन|फ्लो)${RB}`,
      ),
      question: 'What are the main screens, and what does the user do on each?',
    },
    {
      id: 'accounts',
      label: 'Login and accounts',
      weight: 3,
      pattern: u(
        `${LB}(?:log ?in|sign ?up|accounts?|google sign|no login|লগইন|লগ ইন|সাইন আপ|অ্যাকাউন্ট|লগইন লাগবে না|लॉगिन|लॉग इन|साइन अप|अकाउंट|बिना लॉगिन)${RB}`,
      ),
      question: 'Do users need accounts? If so, how do they sign in?',
    },
  ],
  software_api: [
    {
      id: 'inputs_outputs',
      label: 'Inputs and outputs',
      weight: 4,
      deliverable: true,
      pattern: u(`${LB}(?:inputs?|outputs?|csv|json|format|endpoints?|schema|ইনপুট|আউটপুট|इनपुट|आउटपुट)${RB}`),
      question: 'What goes in, and what exactly should come out?',
    },
    {
      id: 'integrations',
      label: 'Integrations',
      weight: 3,
      pattern: u(`${LB}(?:integrat\\w+|stripe|slack|webhook|third[- ]party|google (?:sheets|drive)|ইন্টিগ্রেশন|एकीकरण|इंटीग्रेशन)${RB}`),
      question: 'Which other tools or services must it connect to?',
    },
    {
      id: 'deploy',
      label: 'Where it runs',
      weight: 2,
      pattern: u(`${LB}(?:deploy\\w*|server|aws|vercel|docker|locally|cloud|সার্ভার|ক্লাউড|सर्वर|क्लाउड)${RB}`),
      question: 'Where should it run, and who maintains it afterwards?',
    },
  ],
  design: [
    {
      id: 'formats',
      label: 'File formats and sizes',
      weight: 3,
      deliverable: true,
      pattern: u(`${LB}(?:png|pdf|svg|print|a[3-5]|\\d+\\s*x\\s*\\d+|px|পিডিএফ|প্রিন্ট|पीडीएफ|प्रिंट)${RB}`),
      question: 'Which file formats and sizes do you need?',
    },
    {
      id: 'brand_assets',
      label: 'Brand assets',
      weight: 3,
      pattern: u(`${LB}(?:logo|brand guide|colou?rs?|fonts?|guidelines?|লোগো|রং|রঙ|ফন্ট|लोगो|रंग|फॉन्ट)${RB}`),
      question: 'Do you have a logo, colours and fonts I must follow?',
    },
    {
      id: 'revisions',
      label: 'Number of revisions',
      weight: 2,
      pattern: u(`${LB}(?:revisions?|rounds? of|iterations?|পরিবর্তন|রিভিশন|बदलाव|रिवीजन)${RB}`),
      question: 'How many rounds of changes are included?',
    },
  ],
  marketing: [
    {
      id: 'channels',
      label: 'Channels',
      weight: 4,
      deliverable: true,
      pattern: u(`${LB}(?:instagram|facebook|linkedin|youtube|google ads|newsletter|seo|twitter|tiktok|ইনস্টাগ্রাম|ফেসবুক|ইউটিউব|इंस्टाग्राम|फेसबुक|यूट्यूब)${RB}`),
      question: 'Which channels should this run on?',
    },
    {
      id: 'audience',
      label: 'Target audience',
      weight: 4,
      pattern: u(`${LB}(?:audience|target (?:customers|market)|aged?\\s*\\d+|demographic|students|founders|গ্রাহক|ক্রেতা|শিক্ষার্থী|ग्राहक|छात्र)${RB}`),
      question: 'Who exactly are you trying to reach?',
    },
    {
      id: 'kpi',
      label: 'Goal and measure',
      weight: 3,
      pattern: u(`${LB}(?:goals?|kpis?|leads?|sales|followers|conversions?|reach|বিক্রি|লিড|बिक्री|लीड)${RB}`),
      question: 'What result would make this a success, as a number?',
    },
  ],
  generic: [
    {
      id: 'audience',
      label: 'Who it is for',
      weight: 3,
      pattern: u(`${LB}(?:users?|customers?|audience|students|team|ব্যবহারকারী|গ্রাহক|গ्राहक|यूज़र्स|यूजर्स)${RB}`),
      question: 'Who will use the result, and what do they need to do with it?',
    },
    {
      id: 'platform',
      label: 'Where it will be used',
      weight: 3,
      pattern: u(`${LB}(?:web|mobile|desktop|whats ?app|print|online|ওয়েব|মোবাইল|অনলাইন|वेब|मोबाइल|ऑनलाइन)${RB}`),
      question: 'Where will it be used: web, mobile, print or something else?',
    },
  ],
};

export function checklistFor(type: ProjectType): Decision[] {
  const typed = BY_TYPE[type] ?? [];
  const typedIds = new Set(typed.map((d) => d.id));
  return [...typed, ...COMMON.filter((d) => !typedIds.has(d.id))];
}
