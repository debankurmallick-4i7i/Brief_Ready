import type { OutputLang } from './lang.js';
import type { Category, Decision, ProjectType } from './types.js';

export type { OutputLang };

export const OUTPUT_LANG_LABELS: Record<OutputLang, string> = {
  en: 'English',
  bn: 'বাংলা',
  hi: 'हिन्दी',
};

export interface RenderMessages {
  projectTypeLabel: string;
  mainRequestLabel: string;
  clientAnswerLabel: string;
  noDirectQuote: string;
  noneYet: string;
  nothingVague: string;
  everyDecisionCovered: string;
  noOpenQuestions: string;
  needsClearerAnswer: string;
  tbc: string;
  refReminder: string;
  styleSectionTitle: string;
  sections: {
    summary: string;
    original: string;
    confirmed: string;
    unclear: string;
    missing: string;
    checklist: string;
    done: string;
    questions: string;
    references: string;
  };
  projectTypeNames: Record<ProjectType, string>;
  detailLabels: Record<Category, string>;
}

export interface DecisionText {
  label: string;
  question: string;
  statement: string;
}

export interface WrittenBriefMessages {
  defaultSubject: string;
  subjectPrefixes: Record<ProjectType, string>;
  projectNouns: Record<ProjectType, string>;
  openPointsHeading: string;
  thanksLine: string;
  namePlaceholder: string;
  styleWord: string;
  buildAsWord: string;
  coloursWord: string;
  fontsWord: string;
  platformWebsite: string;
  platformApk: string;
  opener: (tone: 'friendly' | 'formal', hasRealName: boolean, name: string, noun: string) => string;
  leadCore: (tone: 'friendly' | 'formal', sentence: string) => string;
  chosenStyleLine: (name: string, platform: string, palette: string[], fonts?: string, refs?: string[]) => string;
  styleNotesLine: (notes: string[]) => string;
  attachedRefsLine: (refs: string[]) => string;
  budgetAndDeadline: (budget: string, deadline: string) => string;
  budgetOnly: (budget: string) => string;
  deadlineOnly: (deadline: string) => string;
  budgetDeadlineOpen: (tone: 'friendly' | 'formal') => string;
  donePrefix: (done: string) => string;
  scopeIntro: (tone: 'friendly' | 'formal', parts: string) => string;
  unclearDeadlineWithQuote: (quote: string) => string;
  unclearBudgetWithQuote: (quote: string) => string;
  unclearStyleWithQuote: (quote: string) => string;
  unclearWithQuote: (statement: string, quote: string) => string;
  unclearGenericQuote: (quote: string) => string;
  unclearGenericClaim: (claim: string) => string;
  missingFallback: (label: string) => string;
  fallbackNotice: string;
  contactEmail: (email?: string) => string;
  contactPhone: (phone?: string) => string;
  contactEither: (email?: string, phone?: string) => string;
}

export interface I18nBundle {
  lang: OutputLang;
  render: RenderMessages;
  youMentioned: (quote: string, question: string) => string;
  defaultUnclearQuestion: (quoteOrClaim: string) => string;
  vagueQuestionByCategory: (category: Category, quote: string) => string;
  decisions: Record<string, DecisionText>;
  writtenBrief: WrittenBriefMessages;
}

// NEEDS NATIVE REVIEW: Bengali and Hindi template strings and checklist wording.
const EN: I18nBundle = {
  lang: 'en',
  render: {
    projectTypeLabel: 'Project type',
    mainRequestLabel: 'Main request',
    clientAnswerLabel: 'client answer, entered by you',
    noDirectQuote: 'no direct quote',
    noneYet: 'None yet. To be confirmed.',
    nothingVague: 'Nothing vague was found.',
    everyDecisionCovered: 'Every checklist decision is covered.',
    noOpenQuestions: 'No open questions.',
    needsClearerAnswer: 'needs a clearer answer',
    tbc: 'To be confirmed',
    refReminder: 'Reminder: attach these reference image files when sharing this brief.',
    styleSectionTitle: 'Visual style chosen',
    sections: {
      summary: 'Project summary',
      original: "Client's original request",
      confirmed: 'Confirmed requirements',
      unclear: 'Unclear wording',
      missing: 'Decisions still missing',
      checklist: 'Deliverables checklist',
      done: 'Definition of done',
      questions: 'Questions for the client',
      references: 'Visual references',
    },
    projectTypeNames: {
      website: 'Website',
      mobile_app: 'Mobile app',
      software_api: 'Software or API',
      design: 'Design',
      marketing: 'Marketing',
      generic: 'General project',
    },
    detailLabels: {
      deliverable: 'Deliverable',
      feature: 'Feature',
      constraint: 'Constraint',
      deadline: 'Deadline',
      budget: 'Budget',
      responsibility: 'Responsibility',
      style: 'Requested look',
      other: 'Requirement',
    },
  },
  youMentioned: (quote, question) => `You mentioned “${quote}”. ${question}`,
  defaultUnclearQuestion: (q) => `What exactly do you mean by "${q}"?`,
  vagueQuestionByCategory: (_cat, q) => `What exactly do you mean by "${q}"?`,
  decisions: {
    deadline: {
      label: 'Deadline',
      question: 'What exact date does this need to be ready by?',
      statement: "I haven't fixed the exact target date yet and would like to agree on a realistic schedule together.",
    },
    done: {
      label: 'Definition of done',
      question: 'How will we both know the work is finished and accepted?',
      statement: "I haven't defined the exact acceptance criteria for when the work will be considered finished yet.",
    },
    budget: {
      label: 'Budget',
      question: 'What is your budget, as a number or a range?',
      statement: "I haven't set a specific budget range yet and would appreciate your pricing guidance.",
    },
    content_owner: {
      label: 'Who provides the content',
      question: 'Who will write and supply the text, images and logo?',
      statement: "I haven't finalised who will write and provide the text, images, and logo yet.",
    },
    pages: {
      label: 'Page count and names',
      question: 'How many pages, and what is on each?',
      statement: "I'm not sure how many pages I need or what should go on each, and would welcome your advice.",
    },
    contact_method: {
      label: 'Contact method',
      question: 'How should customers reach you: form, phone, email or chat?',
      statement: "I haven't decided yet how customers should contact me on the site (form, phone, WhatsApp, or email).",
    },
    ordering_method: {
      label: 'Ordering method',
      question: 'How should customers place an order: phone, WhatsApp, a form, or online payment?',
      statement: "I haven't decided yet how customers should place or pay for orders (phone, WhatsApp, form, or online payment).",
    },
    style: {
      label: 'Visual style references',
      question: 'Can you share two or three examples of the look you mean?',
      statement: "I don't have visual style examples picked out yet and would welcome your suggestions.",
    },
    domain_hosting: {
      label: 'Domain and hosting',
      question: 'Do you already have a domain and hosting, or do you need them set up?',
      statement: "I haven't sorted out a domain or hosting yet and may need advice on setting them up.",
    },
    platforms: {
      label: 'Platforms',
      question: 'Android, iPhone or both?',
      statement: "I haven't decided yet whether to build for Android, iPhone, or both.",
    },
    screens: {
      label: 'Screens and flows',
      question: 'What are the main screens, and what does the user do on each?',
      statement: "I haven't mapped out all the screens and user flows yet and would welcome your advice.",
    },
    accounts: {
      label: 'Login and accounts',
      question: 'Do users need accounts? If so, how do they sign in?',
      statement: "I haven't decided yet whether users need login accounts or how they should sign in.",
    },
    inputs_outputs: {
      label: 'Inputs and outputs',
      question: 'What goes in, and what exactly should come out?',
      statement: "I haven't finalised the exact input and output formats yet.",
    },
    integrations: {
      label: 'Integrations',
      question: 'Which other tools or services must it connect to?',
      statement: "I haven't finalised which external tools or services this needs to connect with yet.",
    },
    deploy: {
      label: 'Where it runs',
      question: 'Where should it run, and who maintains it afterwards?',
      statement: "I haven't decided yet where this should be hosted or who will maintain it afterwards.",
    },
    formats: {
      label: 'File formats and sizes',
      question: 'Which file formats and sizes do you need?',
      statement: "I haven't finalised the exact file formats and dimensions needed yet.",
    },
    brand_assets: {
      label: 'Brand assets',
      question: 'Do you have a logo, colours and fonts I must follow?',
      statement: "I haven't confirmed which brand assets (logo, colours, or fonts) are ready to share yet.",
    },
    revisions: {
      label: 'Number of revisions',
      question: 'How many rounds of changes are included?',
      statement: "I haven't discussed how many revision rounds we should plan for yet.",
    },
    channels: {
      label: 'Channels',
      question: 'Which channels should this run on?',
      statement: "I haven't decided yet which marketing channels this should run on.",
    },
    audience: {
      label: 'Target audience',
      question: 'Who exactly are you trying to reach?',
      statement: "I haven't narrowed down the exact target audience yet.",
    },
    kpi: {
      label: 'Goal and measure',
      question: 'What result would make this a success, as a number?',
      statement: "I haven't set a concrete numerical goal for measuring success yet.",
    },
    platform: {
      label: 'Where it will be used',
      question: 'Where will it be used: web, mobile, print or something else?',
      statement: "I haven't decided yet whether this should live on web, mobile, print, or another format.",
    },
  },
  writtenBrief: {
    defaultSubject: 'Project brief',
    subjectPrefixes: {
      website: 'Website project brief',
      mobile_app: 'Mobile app project brief',
      software_api: 'Software project brief',
      design: 'Design project brief',
      marketing: 'Marketing project brief',
      generic: 'Project brief',
    },
    projectNouns: {
      website: 'a website',
      mobile_app: 'a mobile app',
      software_api: 'a software or API project',
      design: 'a design project',
      marketing: 'a marketing project',
      generic: 'a new project',
    },
    openPointsHeading: "Things I haven't decided yet:",
    thanksLine: 'Thanks,',
    namePlaceholder: '[Your name]',
    styleWord: 'Style',
    buildAsWord: 'Build as',
    coloursWord: 'Colours',
    fontsWord: 'Fonts',
    platformWebsite: 'Website',
    platformApk: 'Android app (APK)',
    opener: (tone, hasName, name, noun) =>
      tone === 'formal'
        ? hasName
          ? `Hello, my name is ${name}. I am writing to share a brief for ${noun}.`
          : `Hello, I am writing to share a brief for ${noun}.`
        : hasName
          ? `Hi, I'm ${name}, and I'd like to build ${noun}.`
          : `Hi, I'm looking to build ${noun}.`,
    leadCore: (tone, sentence) =>
      tone === 'formal' ? `Specifically, the core requirement is: ${sentence}` : `Specifically, I am looking for: ${sentence}`,
    chosenStyleLine: (name, platform, palette, fonts, refs) => {
      const platformText = platform === 'apk' ? 'an Android app (APK)' : 'a website';
      const fontPart = fonts ? ` paired with ${fonts} typography` : '';
      const refPart = refs && refs.length > 0 ? ` I also attached reference files (${refs.join(', ')}).` : '';
      return `For the look and feel, I'd like the ${name} direction for ${platformText}, using the ${palette.join(', ')} palette${fontPart}.${refPart}`;
    },
    styleNotesLine: (notes) => `For the visual direction: ${notes.join(' ')}`,
    attachedRefsLine: (refs) => `I have attached visual reference files (${refs.join(', ')}).`,
    budgetAndDeadline: (b, d) =>
      `Regarding budget and timeline, ${b.replace(/^My budget is /i, 'my budget is ')} ${d}`,
    budgetOnly: (b) =>
      /^my budget is /i.test(b)
        ? `${b.replace(/^./, (c) => c.toUpperCase())} The target timeline is still open to discuss.`
        : `On budget, ${b} The target timeline is still open to discuss.`,
    deadlineOnly: (d) => `On timing, ${d} The budget is still open to discuss.`,
    budgetDeadlineOpen: (tone) =>
      tone === 'formal'
        ? 'Budget and target timeline have not been finalised yet and remain open to discussion.'
        : "I haven't locked in a fixed budget or timeline yet, so we can align on both once we review the scope.",
    donePrefix: (d) => `For completion criteria: ${d}`,
    scopeIntro: (tone, parts) =>
      tone === 'formal'
        ? `Confirmed scope and deliverables include the following details: ${parts}`
        : `Here are the confirmed details I'd like included: ${parts}`,
    unclearDeadlineWithQuote: (q) => `I haven't fixed the exact deadline yet; I only noted "${q}".`,
    unclearBudgetWithQuote: (q) => `I haven't set a fixed budget number yet (just "${q}") and would appreciate an estimate.`,
    unclearStyleWithQuote: (q) => `I'm not sure yet which visual direction fits the "${q}" look I mentioned, and would welcome your advice.`,
    unclearWithQuote: (s, q) => `${s.replace(/\.$/, '')} (currently noted as "${q}").`,
    unclearGenericQuote: (q) => `I'm not sure yet what "${q}" should cover and would welcome your advice.`,
    unclearGenericClaim: (c) => `I'm not sure yet about "${c}" and would welcome your advice.`,
    missingFallback: (l) => `I haven't finalised ${l.toLowerCase()} yet and would welcome your advice.`,
    fallbackNotice: 'A simpler template-based brief was used because AI writing was unavailable.',
    contactEmail: (e) => (e ? `You can reach me by email at ${e}.` : 'You can reach me by email.'),
    contactPhone: (p) => (p ? `You can reach me by phone or WhatsApp at ${p}.` : 'You can reach me by phone or WhatsApp.'),
    contactEither: (e, p) => {
      if (e && p) return `You can reach me by email at ${e} or by phone / WhatsApp at ${p}.`;
      if (e) return `You can reach me by email at ${e}, or by phone / WhatsApp.`;
      if (p) return `You can reach me by phone or WhatsApp at ${p}, or by email.`;
      return 'You can reach me by email, phone, or WhatsApp.';
    },
  },
};

const BN: I18nBundle = {
  lang: 'bn',
  render: {
    projectTypeLabel: 'প্রজেক্টের ধরন',
    mainRequestLabel: 'মূল চাহিদা',
    clientAnswerLabel: 'ক্লায়েন্টের উত্তর (আপনার লেখা)',
    noDirectQuote: 'সরাসরি উদ্ধৃতি নেই',
    noneYet: 'এখনও কিছু নিশ্চিত হয়নি। পরে ঠিক করতে হবে।',
    nothingVague: 'অস্পষ্ট কিছু পাওয়া যায়নি।',
    everyDecisionCovered: 'সব চেকলিস্ট সিদ্ধান্ত কভার করা হয়েছে।',
    noOpenQuestions: 'কোনো বাকি প্রশ্ন নেই।',
    needsClearerAnswer: 'আরও স্পষ্ট করা প্রয়োজন',
    tbc: 'ঠিক করতে হবে',
    refReminder: 'মনে রাখবেন: এই ব্রিফ পাঠানোর সময় রেফারেন্স ছবিগুলো সংযুক্ত করুন।',
    styleSectionTitle: 'নির্বাচিত ভিজ্যুয়াল স্টাইল',
    sections: {
      summary: 'প্রজেক্টের সারসংক্ষেপ',
      original: 'ক্লায়েন্টের মূল বার্তা',
      confirmed: 'নিশ্চিত চাহিদাসমূহ',
      unclear: 'অস্পষ্ট কথা',
      missing: 'যে সিদ্ধান্তগুলো এখনও বাকি',
      checklist: 'ডেলিভারেবল চেকলিস্ট',
      done: 'কাজ শেষ হওয়ার শর্ত',
      questions: 'ক্লায়েন্টের জন্য প্রশ্ন',
      references: 'ভিজ্যুয়াল রেফারেন্স',
    },
    projectTypeNames: {
      website: 'ওয়েবসাইট',
      mobile_app: 'মোবাইল অ্যাপ',
      software_api: 'সফটওয়্যার বা এপিআই',
      design: 'ডিজাইন',
      marketing: 'মার্কেটিং',
      generic: 'সাধারণ প্রজেক্ট',
    },
    detailLabels: {
      deliverable: 'ডেলিভারেবল',
      feature: 'ফিচার',
      constraint: 'সীমাবদ্ধতা',
      deadline: 'সময়সীমা',
      budget: 'বাজেট',
      responsibility: 'দায়িত্ব',
      style: 'পছন্দের লুক',
      other: 'চাহিদা',
    },
  },
  youMentioned: (quote, question) => `আপনি বলেছেন “${quote}”। ${question}`,
  defaultUnclearQuestion: (q) => `"${q}" বলতে আপনি ঠিক কী বোঝাচ্ছেন?`,
  vagueQuestionByCategory: (_cat, q) => `"${q}" বলতে আপনি ঠিক কী বোঝাচ্ছেন?`,
  decisions: {
    deadline: {
      label: 'সময়সীমা',
      question: 'কাজটি ঠিক কোন তারিখের মধ্যে তৈরি হতে হবে?',
      statement: 'আমি এখনও নির্দিষ্ট তারিখ ঠিক করিনি; একসাথে বাস্তবসম্মত সময়সূচি ঠিক করতে চাই।',
    },
    done: {
      label: 'কাজ শেষ হওয়ার শর্ত',
      question: 'কাজটি সম্পূর্ণ হয়েছে তা আমরা কীভাবে বুঝব ও অনুমোদন করব?',
      statement: 'কাজটি কখন সম্পূর্ণ হিসেবে ধরা হবে তার নির্দিষ্ট শর্ত আমি এখনও ঠিক করিনি।',
    },
    budget: {
      label: 'বাজেট',
      question: 'আপনার বাজেট কত (সংখ্যা বা আনুমানিক পরিসর)?',
      statement: 'আমি এখনও নির্দিষ্ট বাজেট ঠিক করিনি; আপনার খরচের ধারণা পেলে সুবিধা হবে।',
    },
    content_owner: {
      label: 'কনটেন্ট কে দেবেন',
      question: 'লেখা, ছবি এবং লোগো কে তৈরি ও সরবরাহ করবেন?',
      statement: 'লেখা, ছবি ও লোগো কে দেবেন তা এখনও ঠিক করিনি।',
    },
    pages: {
      label: 'পাতার সংখ্যা ও নাম',
      question: 'মোট কয়টি পাতা লাগবে এবং প্রতিটি পাতায় কী থাকবে?',
      statement: 'কয়টি পাতা লাগবে আর কোন পাতায় কী থাকবে তা এখনও ঠিক করিনি; আপনার পরামর্শ পেলে ভালো হয়।',
    },
    contact_method: {
      label: 'যোগাযোগের মাধ্যম',
      question: 'গ্রাহকরা কীভাবে যোগাযোগ করবেন: ফর্ম, ফোন, ইমেইল না চ্যাট?',
      statement: 'গ্রাহকরা সাইটে কীভাবে যোগাযোগ করবেন (ফর্ম, ফোন, হোয়াটসঅ্যাপ বা ইমেইল) তা এখনও ঠিক করিনি।',
    },
    ordering_method: {
      label: 'অর্ডারের মাধ্যম',
      question: 'গ্রাহকরা কীভাবে অর্ডার দেবেন: ফোন, হোয়াটসঅ্যাপ, ফর্ম না অনলাইন পেমেন্ট?',
      statement: 'গ্রাহকরা কীভাবে অর্ডার বা পেমেন্ট করবেন তা এখনও ঠিক করিনি।',
    },
    style: {
      label: 'ভিজ্যুয়াল স্টাইলের উদাহরণ',
      question: 'আপনি যেমন লুক চাইছেন তার দুই-তিনটি উদাহরণ বা লিংক শেয়ার করতে পারবেন?',
      statement: 'পছন্দের ডিজাইনের কোনো উদাহরণ এখনও ঠিক করিনি; আপনার সাজেশন পেলে ভালো হয়।',
    },
    domain_hosting: {
      label: 'ডোমেইন ও হোস্টিং',
      question: 'আপনার কি ডোমেইন ও হোস্টিং আছে, নাকি সেগুলো সেটআপ করে দিতে হবে?',
      statement: 'ডোমেইন বা হোস্টিং এখনও ঠিক করা হয়নি; সেটআপের বিষয়ে পরামর্শ দরকার হতে পারে।',
    },
    platforms: {
      label: 'প্ল্যাটফর্ম',
      question: 'অ্যান্ড্রয়েড, আইফোন নাকি দুটিতেই চলবে?',
      statement: 'অ্যাপটি অ্যান্ড্রয়েড, আইফোন না দুটিতেই হবে তা এখনও ঠিক করিনি।',
    },
    screens: {
      label: 'স্ক্রিন ও ফ্লো',
      question: 'মূল স্ক্রিনগুলো কী কী এবং প্রতিটিতে ব্যবহারকারী কী করবেন?',
      statement: 'সব স্ক্রিন এবং ইউজার ফ্লো এখনও সাজানো হয়নি; আপনার পরামর্শ স্বাগত।',
    },
    accounts: {
      label: 'লগইন ও অ্যাকাউন্ট',
      question: 'ব্যবহারকারীদের কি অ্যাকাউন্ট বা লগইন লাগবে?',
      statement: 'ব্যবহারকারীদের লগইন অ্যাকাউন্ট লাগবে কি না তা এখনও ঠিক করিনি।',
    },
    inputs_outputs: {
      label: 'ইনপুট ও আউটপুট',
      question: 'এতে কী ইনপুট যাবে এবং ঠিক কী আউটপুট আসতে হবে?',
      statement: 'ইনপুট এবং আউটপুটের নির্দিষ্ট ফরম্যাট এখনও চূড়ান্ত করিনি।',
    },
    integrations: {
      label: 'ইন্টিগ্রেশন',
      question: 'অন্য কোন টুল বা সার্ভিসের সাথে এটি যুক্ত করতে হবে?',
      statement: 'কোন বাইরের টুল বা সার্ভিসের সাথে যুক্ত হবে তা এখনও চূড়ান্ত করিনি।',
    },
    deploy: {
      label: 'কোথায় চলবে',
      question: 'এটি কোথায় হোস্ট হবে এবং পরে কে রক্ষণাবেক্ষণ করবে?',
      statement: 'এটি কোথায় হোস্ট করা হবে এবং পরে কে দেখভাল করবে তা এখনও ঠিক করিনি।',
    },
    formats: {
      label: 'ফাইল ফরম্যাট ও সাইজ',
      question: 'আপনার কোন ফাইল ফরম্যাট এবং মাপ প্রয়োজন?',
      statement: 'নির্দিষ্ট ফাইল ফরম্যাট ও সাইজ এখনও চূড়ান্ত করিনি।',
    },
    brand_assets: {
      label: 'ব্র্যান্ড অ্যাসেট',
      question: 'লোগো, রঙ এবং ফন্ট কি আগে থেকে তৈরি আছে?',
      statement: 'কোন ব্র্যান্ড অ্যাসেট (লোগো, রঙ বা ফন্ট) এখন প্রস্তুত আছে তা এখনও নিশ্চিত করিনি।',
    },
    revisions: {
      label: 'রিভিশনের সংখ্যা',
      question: 'কত বার পরিবর্তনের সুযোগ থাকবে?',
      statement: 'কত রাউন্ড রিভিশন থাকবে তা এখনও আলোচনা করিনি।',
    },
    channels: {
      label: 'চ্যানেল',
      question: 'কোন কোন প্ল্যাটফর্মে প্রচার চালানো হবে?',
      statement: 'কোন মার্কেটিং চ্যানেলগুলোতে কাজ হবে তা এখনও ঠিক করিনি।',
    },
    audience: {
      label: 'টার্গেট দর্শক',
      question: 'আপনি ঠিক কাদের কাছে পৌঁছাতে চান?',
      statement: 'টার্গেট কাস্টমার বা দর্শক কারা তা এখনও নির্দিষ্ট করিনি।',
    },
    kpi: {
      label: 'লক্ষ্য ও পরিমাপ',
      question: 'কোন ফলাফল পেলে আপনি কাজটিকে সফল মনে করবেন?',
      statement: 'সফলতা মাপার নির্দিষ্ট লক্ষ্য এখনও ঠিক করিনি।',
    },
    platform: {
      label: 'কোথায় ব্যবহার হবে',
      question: 'এটি কোথায় ব্যবহার হবে: ওয়েব, মোবাইল, প্রিন্ট নাকি অন্য কিছু?',
      statement: 'এটি ওয়েব, মোবাইল নাকি প্রিন্টে হবে তা এখনও ঠিক করিনি।',
    },
  },
  writtenBrief: {
    defaultSubject: 'প্রজেক্ট ব্রিফ',
    subjectPrefixes: {
      website: 'ওয়েবসাইট প্রজেক্ট ব্রিফ',
      mobile_app: 'মোবাইল অ্যাপ প্রজেক্ট ব্রিফ',
      software_api: 'সফটওয়্যার প্রজেক্ট ব্রিফ',
      design: 'ডিজাইন প্রজেক্ট ব্রিফ',
      marketing: 'মার্কেটিং প্রজেক্ট ব্রিফ',
      generic: 'প্রজেক্ট ব্রিফ',
    },
    projectNouns: {
      website: 'একটি ওয়েবসাইট',
      mobile_app: 'একটি মোবাইল অ্যাপ',
      software_api: 'একটি সফটওয়্যার বা এপিআই প্রজেক্ট',
      design: 'একটি ডিজাইন প্রজেক্ট',
      marketing: 'একটি মার্কেটিং প্রজেক্ট',
      generic: 'একটি নতুন প্রজেক্ট',
    },
    openPointsHeading: 'যে বিষয়গুলো এখনও ঠিক করিনি:',
    thanksLine: 'ধন্যবাদ,',
    namePlaceholder: '[আপনার নাম]',
    styleWord: 'স্টাইল',
    buildAsWord: 'ধরন',
    coloursWord: 'রঙ',
    fontsWord: 'ফন্ট',
    platformWebsite: 'ওয়েবসাইট',
    platformApk: 'অ্যান্ড্রয়েড অ্যাপ (APK)',
    opener: (tone, hasName, name, noun) =>
      tone === 'formal'
        ? hasName
          ? `নমস্কার, আমার নাম ${name}। আমি ${noun} তৈরির জন্য এই প্রজেক্ট ব্রিফটি পাঠাচ্ছি।`
          : `নমস্কার, আমি ${noun} তৈরির জন্য এই প্রজেক্ট ব্রিফটি পাঠাচ্ছি।`
        : hasName
          ? `হ্যালো, আমি ${name}। আমি ${noun} তৈরি করাতে চাই।`
          : `হ্যালো, আমি ${noun} তৈরি করাতে চাই।`,
    leadCore: (tone, sentence) =>
      tone === 'formal' ? `মূল চাহিদাটি হলো: ${sentence}` : `বিশেষভাবে আমার যা দরকার: ${sentence}`,
    chosenStyleLine: (name, platform, palette, fonts, refs) => {
      const platformText = platform === 'apk' ? 'অ্যান্ড্রয়েড অ্যাপের (APK)' : 'ওয়েবসাইটের';
      const fontPart = fonts ? ` এবং ${fonts} ফন্ট` : '';
      const refPart = refs && refs.length > 0 ? ` সাথে রেফারেন্স ফাইল (${refs.join(', ')}) সংযুক্ত করেছি।` : '';
      return `ডিজাইন ও লুকের জন্য আমি ${platformText} ক্ষেত্রে ${name} স্টাইল পছন্দ করেছি, যেখানে রঙ থাকবে ${palette.join(', ')}${fontPart}।${refPart}`;
    },
    styleNotesLine: (notes) => `ভিজ্যুয়াল ডিজাইনের ক্ষেত্রে: ${notes.join(' ')}`,
    attachedRefsLine: (refs) => `আমি ভিজ্যুয়াল রেফারেন্স ফাইল (${refs.join(', ')}) সংযুক্ত করেছি।`,
    budgetAndDeadline: (b, d) => `বাজেট ও সময়সীমা সম্পর্কে: ${b} ${d}`,
    budgetOnly: (b) => `বাজেট সম্পর্কে: ${b} কাজ শেষের নির্দিষ্ট তারিখ নিয়ে কথা বলে ঠিক করা যাবে।`,
    deadlineOnly: (d) => `সময়সীমা সম্পর্কে: ${d} বাজেট নিয়ে আলোচনা করে ঠিক করা যাবে।`,
    budgetDeadlineOpen: (tone) =>
      tone === 'formal'
        ? 'বাজেট এবং নির্দিষ্ট সময়সীমা এখনও চূড়ান্ত হয়নি এবং আলোচনার মাধ্যমে ঠিক করা হবে।'
        : 'আমি এখনও নির্দিষ্ট বাজেট বা তারিখ ঠিক করিনি; কাজের পরিধি দেখে দুটোই একসাথে ঠিক করা যাবে।',
    donePrefix: (d) => `কাজ শেষ হওয়ার শর্ত: ${d}`,
    scopeIntro: (tone, parts) =>
      tone === 'formal'
        ? `নিশ্চিতকৃত কাজের বিবরণগুলো হলো: ${parts}`
        : `এখন পর্যন্ত নিশ্চিত করা বিষয়গুলো হলো: ${parts}`,
    unclearDeadlineWithQuote: (q) => `আমি এখনও নির্দিষ্ট তারিখ ঠিক করিনি; শুধু "${q}" উল্লেখ করেছি।`,
    unclearBudgetWithQuote: (q) => `আমি এখনও নির্দিষ্ট বাজেট ঠিক করিনি (শুধু "${q}" বলেছি); আপনার পরামর্শ পেলে সুবিধা হবে।`,
    unclearStyleWithQuote: (q) => `আমি "${q}" লুক বলতে ঠিক কোন স্টাইল রাখব তা এখনও ঠিক করিনি; আপনার সাজেশন স্বাগত।`,
    unclearWithQuote: (s, q) => `${s.replace(/[।\s.]+$/, '')} (বর্তমানে লেখা আছে "${q}")।`,
    unclearGenericQuote: (q) => `"${q}" বলতে ঠিক কী কী থাকবে তা এখনও চূড়ান্ত করিনি; আপনার পরামর্শ পেলে ভালো হয়।`,
    unclearGenericClaim: (c) => `"${c}" বিষয়টি এখনও চূড়ান্ত করিনি; আপনার পরামর্শ পেলে ভালো হয়।`,
    missingFallback: (l) => `${l} বিষয়টি এখনও ঠিক করিনি; আপনার পরামর্শ পেলে ভালো হয়।`,
    fallbackNotice: 'এআই রাইটিং উপলব্ধ না থাকায় টেমপ্লেট-ভিত্তিক সহজ ব্রিফ ব্যবহার করা হয়েছে।',
    contactEmail: (e) => (e ? `আমার সাথে ইমেইলে যোগাযোগ করতে পারেন: ${e}।` : 'আমার সাথে ইমেইলে যোগাযোগ করতে পারেন।'),
    contactPhone: (p) =>
      p ? `আমার সাথে ফোন বা হোয়াটসঅ্যাপে যোগাযোগ করতে পারেন: ${p}।` : 'আমার সাথে ফোন বা হোয়াটসঅ্যাপে যোগাযোগ করতে পারেন।',
    contactEither: (e, p) => {
      if (e && p) return `আমার সাথে ইমেইলে (${e}) অথবা ফোন / হোয়াটসঅ্যাপে (${p}) যোগাযোগ করতে পারেন।`;
      if (e) return `আমার সাথে ইমেইলে (${e}) অথবা ফোন / হোয়াটসঅ্যাপে যোগাযোগ করতে পারেন।`;
      if (p) return `আমার সাথে ফোন / হোয়াটসঅ্যাপে (${p}) অথবা ইমেইলে যোগাযোগ করতে পারেন।`;
      return 'আমার সাথে ইমেইল, ফোন বা হোয়াটসঅ্যাপে যোগাযোগ করতে পারেন।';
    },
  },
};

const HI: I18nBundle = {
  lang: 'hi',
  render: {
    projectTypeLabel: 'प्रोजेक्ट का प्रकार',
    mainRequestLabel: 'मुख्य ज़रूरत',
    clientAnswerLabel: 'क्लाइंट का जवाब (आपके द्वारा दर्ज)',
    noDirectQuote: 'सीधा उद्धरण नहीं',
    noneYet: 'अभी कुछ तय नहीं है। पुष्टि करनी बाकी है।',
    nothingVague: 'कोई अस्पष्ट शब्द नहीं मिला।',
    everyDecisionCovered: 'सभी चेकलिस्ट निर्णय पूरे हो चुके हैं।',
    noOpenQuestions: 'कोई बाकी प्रश्न नहीं है।',
    needsClearerAnswer: 'अधिक स्पष्टता चाहिए',
    tbc: 'तय करना बाकी',
    refReminder: 'ध्यान रखें: यह ब्रीफ साझा करते समय संदर्भ चित्र फ़ाइलें साथ संलग्न करें।',
    styleSectionTitle: 'चुना गया विज़ुअल स्टाइल',
    sections: {
      summary: 'प्रोजेक्ट का सारांश',
      original: 'क्लाइंट का मूल संदेश',
      confirmed: 'पुष्ट की गई ज़रूरतें',
      unclear: 'अस्पष्ट शब्द',
      missing: 'बाकी निर्णय',
      checklist: 'डिलिवरेबल चेकलिस्ट',
      done: 'काम पूरा होने की शर्त',
      questions: 'क्लाइंट के लिए सवाल',
      references: 'विज़ुअल संदर्भ',
    },
    projectTypeNames: {
      website: 'वेबसाइट',
      mobile_app: 'मोबाइल ऐप',
      software_api: 'सॉफ्टवेयर या एपीआई',
      design: 'डिज़ाइन',
      marketing: 'मार्केटिंग',
      generic: 'सामान्य प्रोजेक्ट',
    },
    detailLabels: {
      deliverable: 'डिलिवरेबल',
      feature: 'फीचर',
      constraint: 'सीमा / शर्त',
      deadline: 'समयसीमा',
      budget: 'बजट',
      responsibility: 'ज़िम्मेदारी',
      style: 'पसंद का लुक',
      other: 'ज़रूरत',
    },
  },
  youMentioned: (quote, question) => `आपने कहा “${quote}”। ${question}`,
  defaultUnclearQuestion: (q) => `"${q}" से आपका क्या मतलब है?`,
  vagueQuestionByCategory: (_cat, q) => `"${q}" से आपका क्या मतलब है?`,
  decisions: {
    deadline: {
      label: 'समयसीमा',
      question: 'यह काम किस तारीख तक तैयार होना चाहिए?',
      statement: 'मैंने अभी तक पक्की तारीख तय नहीं की है; साथ मिलकर व्यावहारिक समयसीमा तय करना चाहूंगा।',
    },
    done: {
      label: 'काम पूरा होने की शर्त',
      question: 'हम दोनों कैसे तय करेंगे कि काम पूरा हो गया है और स्वीकार्य है?',
      statement: 'मैंने अभी यह तय नहीं किया है कि काम किस आधार पर पूरा माना जाएगा।',
    },
    budget: {
      label: 'बजट',
      question: 'आपका बजट कितना है (कोई संख्या या रेंज)?',
      statement: 'मैंने अभी कोई पक्का बजट तय नहीं किया है; आपके अनुमान से मुझे मदद मिलेगी।',
    },
    content_owner: {
      label: 'कंटेंट कौन देगा',
      question: 'टेक्स्ट, तस्वीरें और लोगो कौन लिखेगा और उपलब्ध कराएगा?',
      statement: 'मैंने अभी यह तय नहीं किया है कि टेक्स्ट, तस्वीरें और लोगो कौन देगा।',
    },
    pages: {
      label: 'पेज की संख्या और नाम',
      question: 'कुल कितने पेज चाहिए और हर पेज पर क्या होगा?',
      statement: 'मुझे अभी पक्का नहीं है कि कितने पेज चाहिए और हर पेज पर क्या होगा; आपकी सलाह उपयोगी रहेगी।',
    },
    contact_method: {
      label: 'संपर्क का तरीका',
      question: 'ग्राहक आपसे कैसे संपर्क करें: फॉर्म, फोन, ईमेल या चैट?',
      statement: 'मैंने अभी यह तय नहीं किया है कि ग्राहक साइट पर कैसे संपर्क करेंगे (फॉर्म, फोन, व्हाट्सएप या ईमेल)।',
    },
    ordering_method: {
      label: 'ऑर्डर करने का तरीका',
      question: 'ग्राहक ऑर्डर कैसे दें: फोन, व्हाट्सएप, फॉर्म या ऑनलाइन पेमेंट?',
      statement: 'मैंने अभी यह तय नहीं किया है कि ग्राहक ऑर्डर या भुगतान कैसे करेंगे।',
    },
    style: {
      label: 'विज़ुअल स्टाइल के उदाहरण',
      question: 'आप किस तरह का लुक चाहते हैं, इसके दो-तीन उदाहरण या लिंक साझा कर सकते हैं?',
      statement: 'मैंने अभी विज़ुअल डिज़ाइन के कोई उदाहरण नहीं चुने हैं; आपके सुझावों का स्वागत है।',
    },
    domain_hosting: {
      label: 'डोमेन और होस्टिंग',
      question: 'क्या आपके पास डोमेन और होस्टिंग पहले से हैं, या इन्हें सेटअप करना होगा?',
      statement: 'मैंने अभी डोमेन या होस्टिंग का इंतज़ाम नहीं किया है; इसके सेटअप पर सलाह की ज़रूरत पड़ सकती है।',
    },
    platforms: {
      label: 'प्लेटफ़ॉर्म',
      question: 'एंड्रॉइड, आईफोन या दोनों?',
      statement: 'मैंने अभी यह तय नहीं किया है कि ऐप एंड्रॉइड, आईफोन या दोनों के लिए बनाना है।',
    },
    screens: {
      label: 'स्क्रीन और फ्लो',
      question: 'मुख्य स्क्रीन कौन-सी होंगी और हर स्क्रीन पर यूज़र क्या करेगा?',
      statement: 'मैंने अभी सभी स्क्रीन और यूज़र फ्लो तय नहीं किए हैं; आपकी सलाह उपयोगी रहेगी।',
    },
    accounts: {
      label: 'लॉगिन और अकाउंट',
      question: 'क्या यूज़र्स को अकाउंट बनाना होगा, और वे साइन इन कैसे करेंगे?',
      statement: 'मैंने अभी यह तय नहीं किया है कि यूज़र्स के लिए लॉगिन अकाउंट ज़रूरी होंगे या नहीं।',
    },
    inputs_outputs: {
      label: 'इनपुट और आउटपुट',
      question: 'सिस्टम में क्या इनपुट जाएगा और ठीक क्या आउटपुट आना चाहिए?',
      statement: 'मैंने अभी सही इनपुट और आउटपुट फ़ॉर्मेट तय नहीं किए हैं।',
    },
    integrations: {
      label: 'इंटीग्रेशन',
      question: 'इसे किन अन्य टूल्स या सेवाओं से जुड़ना होगा?',
      statement: 'मैंने अभी यह तय नहीं किया है कि इसे किन बाहरी टूल्स या सेवाओं से जोड़ना है।',
    },
    deploy: {
      label: 'यह कहाँ चलेगा',
      question: 'यह कहाँ होस्ट होगा और बाद में इसकी देखभाल कौन करेगा?',
      statement: 'मैंने अभी यह तय नहीं किया है कि इसे कहाँ होस्ट किया जाएगा और बाद में इसे कौन संभालेगा।',
    },
    formats: {
      label: 'फ़ाइल फ़ॉर्मेट और साइज़',
      question: 'आपको कौन-से फ़ाइल फ़ॉर्मेट और साइज़ चाहिए?',
      statement: 'मैंने अभी सटीक फ़ाइल फ़ॉर्मेट और साइज़ तय नहीं किए हैं।',
    },
    brand_assets: {
      label: 'ब्रांड एसेट्स',
      question: 'क्या आपके पास लोगो, रंग और फ़ॉन्ट पहले से तैयार हैं?',
      statement: 'मैंने अभी यह पक्का नहीं किया है कि कौन-से ब्रांड एसेट्स (लोगो, रंग, फ़ॉन्ट) साझा करने के लिए तैयार हैं।',
    },
    revisions: {
      label: 'बदलाव के राउंड',
      question: 'इसमें बदलाव के कितने राउंड शामिल रहेंगे?',
      statement: 'मैंने अभी यह चर्चा नहीं की है कि बदलाव के कितने राउंड रखने चाहिए।',
    },
    channels: {
      label: 'चैनल',
      question: 'यह किन-किन प्लेटफ़ॉर्म पर चलना चाहिए?',
      statement: 'मैंने अभी यह तय नहीं किया है कि यह किन मार्केटिंग चैनलों पर चलेगा।',
    },
    audience: {
      label: 'लक्षित दर्शक',
      question: 'आप ठीक किन लोगों तक पहुँचना चाहते हैं?',
      statement: 'मैंने अभी सटीक लक्षित ग्राहकों या दर्शकों को तय नहीं किया है।',
    },
    kpi: {
      label: 'लक्ष्य और माप',
      question: 'किस परिणाम से आप इस काम को सफल मानेंगे?',
      statement: 'मैंने अभी सफलता मापने का कोई ठोस लक्ष्य तय नहीं किया है।',
    },
    platform: {
      label: 'यह कहाँ उपयोग होगा',
      question: 'यह कहाँ उपयोग होगा: वेब, मोबाइल, प्रिंट या कुछ और?',
      statement: 'मैंने अभी यह तय नहीं किया है कि यह वेब, मोबाइल या प्रिंट किस रूप में होगा।',
    },
  },
  writtenBrief: {
    defaultSubject: 'प्रोजेक्ट ब्रीफ',
    subjectPrefixes: {
      website: 'वेबसाइट प्रोजेक्ट ब्रीफ',
      mobile_app: 'मोबाइल ऐप प्रोजेक्ट ब्रीफ',
      software_api: 'सॉफ्टवेयर प्रोजेक्ट ब्रीफ',
      design: 'डिज़ाइन प्रोजेक्ट ब्रीफ',
      marketing: 'मार्केटिंग प्रोजेक्ट ब्रीफ',
      generic: 'प्रोजेक्ट ब्रीफ',
    },
    projectNouns: {
      website: 'एक वेबसाइट',
      mobile_app: 'एक मोबाइल ऐप',
      software_api: 'एक सॉफ्टवेयर या एपीआई प्रोजेक्ट',
      design: 'एक डिज़ाइन प्रोजेक्ट',
      marketing: 'एक मार्केटिंग प्रोजेक्ट',
      generic: 'एक नया प्रोजेक्ट',
    },
    openPointsHeading: 'जो बातें अभी तय नहीं की हैं:',
    thanksLine: 'धन्यवाद,',
    namePlaceholder: '[आपका नाम]',
    styleWord: 'स्टाइल',
    buildAsWord: 'प्रकार',
    coloursWord: 'रंग',
    fontsWord: 'फ़ॉन्ट',
    platformWebsite: 'वेबसाइट',
    platformApk: 'एंड्रॉइड ऐप (APK)',
    opener: (tone, hasName, name, noun) =>
      tone === 'formal'
        ? hasName
          ? `नमस्ते, मेरा नाम ${name} है। मैं ${noun} बनवाने के लिए यह प्रोजेक्ट ब्रीफ साझा कर रहा/रही हूँ।`
          : `नमस्ते, मैं ${noun} बनवाने के लिए यह प्रोजेक्ट ब्रीफ साझा कर रहा/रही हूँ।`
        : hasName
          ? `नमस्ते, मैं ${name} हूँ और मैं ${noun} बनवाना चाहता/चाहती हूँ।`
          : `नमस्ते, मैं ${noun} बनवाना चाहता/चाहती हूँ।`,
    leadCore: (tone, sentence) =>
      tone === 'formal' ? `मुख्य आवश्यकता यह है: ${sentence}` : `खासतौर पर मेरी यह ज़रूरत है: ${sentence}`,
    chosenStyleLine: (name, platform, palette, fonts, refs) => {
      const platformText = platform === 'apk' ? 'एंड्रॉइड ऐप (APK)' : 'वेबसाइट';
      const fontPart = fonts ? ` और ${fonts} फ़ॉन्ट` : '';
      const refPart = refs && refs.length > 0 ? ` मैंने संदर्भ फ़ाइलें (${refs.join(', ')}) भी संलग्न की हैं।` : '';
      return `लुक और स्टाइल के लिए मैंने ${platformText} हेतु ${name} दिशा चुनी है, जिसमें रंग ${palette.join(', ')}${fontPart} रहेंगे।${refPart}`;
    },
    styleNotesLine: (notes) => `विज़ुअल डिज़ाइन के लिए: ${notes.join(' ')}`,
    attachedRefsLine: (refs) => `मैंने विज़ुअल संदर्भ फ़ाइलें (${refs.join(', ')}) संलग्न की हैं।`,
    budgetAndDeadline: (b, d) => `बजट और समयसीमा के बारे में: ${b} ${d}`,
    budgetOnly: (b) => `बजट के बारे में: ${b} काम पूरा होने की तारीख पर हम चर्चा करके निर्णय ले सकते हैं।`,
    deadlineOnly: (d) => `समयसीमा के बारे में: ${d} बजट पर हम चर्चा करके निर्णय ले सकते हैं।`,
    budgetDeadlineOpen: (tone) =>
      tone === 'formal'
        ? 'बजट और समयसीमा अभी अंतिम रूप से तय नहीं हैं और चर्चा के लिए खुले हैं।'
        : 'मैंने अभी कोई पक्का बजट या तारीख तय नहीं की है; काम का दायरा देखकर दोनों तय किए जा सकते हैं।',
    donePrefix: (d) => `काम पूरा होने की शर्त: ${d}`,
    scopeIntro: (tone, parts) =>
      tone === 'formal'
        ? `पुष्ट किए गए कार्य और विवरण इस प्रकार हैं: ${parts}`
        : `अभी तक तय की गई मुख्य बातें ये हैं: ${parts}`,
    unclearDeadlineWithQuote: (q) => `मैंने अभी पक्की तारीख तय नहीं की है; केवल "${q}" लिखा था।`,
    unclearBudgetWithQuote: (q) => `मैंने अभी कोई निश्चित बजट तय नहीं किया है (केवल "${q}" कहा था); आपके अनुमान से मदद मिलेगी।`,
    unclearStyleWithQuote: (q) => `मैं अभी पक्का नहीं हूँ कि "${q}" लुक में कौन-सा स्टाइल सबसे ठीक रहेगा; आपकी सलाह उपयोगी होगी।`,
    unclearWithQuote: (s, q) => `${s.replace(/[।\s.]+$/, '')} (अभी "${q}" लिखा है)।`,
    unclearGenericQuote: (q) => `मैं अभी तय नहीं कर पाया/पाई हूँ कि "${q}" में क्या-क्या शामिल होगा; आपकी सलाह का स्वागत है।`,
    unclearGenericClaim: (c) => `मैं अभी "${c}" के बारे में पक्का नहीं हूँ; आपकी सलाह का स्वागत है।`,
    missingFallback: (l) => `मैंने अभी ${l} के बारे में अंतिम निर्णय नहीं लिया है; आपकी सलाह उपयोगी रहेगी।`,
    fallbackNotice: 'AI लेखन उपलब्ध न होने के कारण टेम्प्लेट-आधारित सरल ब्रीफ तैयार किया गया है।',
    contactEmail: (e) => (e ? `आप मुझसे ईमेल (${e}) पर संपर्क कर सकते हैं।` : 'आप मुझसे ईमेल पर संपर्क कर सकते हैं।'),
    contactPhone: (p) =>
      p ? `आप मुझसे फोन या व्हाट्सएप (${p}) पर संपर्क कर सकते हैं।` : 'आप मुझसे फोन या व्हाट्सएप पर संपर्क कर सकते हैं।',
    contactEither: (e, p) => {
      if (e && p) return `आप मुझसे ईमेल (${e}) या फोन / व्हाट्सएप (${p}) पर संपर्क कर सकते हैं।`;
      if (e) return `आप मुझसे ईमेल (${e}) या फोन / व्हाट्सएप पर संपर्क कर सकते हैं।`;
      if (p) return `आप मुझसे फोन / व्हाट्सएप (${p}) या ईमेल पर संपर्क कर सकते हैं।`;
      return 'आप मुझसे ईमेल, फोन या व्हाट्सएप पर संपर्क कर सकते हैं।';
    },
  },
};

const BUNDLES: Record<OutputLang, I18nBundle> = { en: EN, bn: BN, hi: HI };

export function getI18n(lang: OutputLang = 'en'): I18nBundle {
  return BUNDLES[lang] ?? EN;
}

export function localizeDecision(decision: Decision, lang: OutputLang): Decision {
  if (lang === 'en') return decision;
  const t = getI18n(lang).decisions[decision.id];
  if (!t) return decision;
  return { ...decision, label: t.label, question: t.question };
}

export interface TopicOptionsEntry {
  test: RegExp;
  options: Record<OutputLang, string[]>;
}

// NEEDS NATIVE REVIEW: Localized topic keywords and answer pills for Bengali & Hindi.
export const LOCAL_QUESTION_BANKS: TopicOptionsEntry[] = [
  {
    test: /deadline|exact date|ready by|timeline|time for|সময়সীমা|তারিখ|কবে|কোন তারিখের|समयसीमा|तारीख|कब तक/iu,
    options: {
      en: ['Within 2 weeks', 'Within 1 month', 'In 2–3 months', 'By a fixed date I will share', 'Not sure yet'],
      bn: ['২ সপ্তাহের মধ্যে', '১ মাসের মধ্যে', '২–৩ মাসের মধ্যে', 'আমি নির্দিষ্ট তারিখ জানাব', 'এখনও ঠিক করিনি'],
      hi: ['२ हफ्ते में', '१ महीने में', '२–३ महीने में', 'मैं पक्की तारीख बताऊँगा', 'अभी तय नहीं है'],
    },
  },
  {
    test: /firm|flexible|range fixed|বাজেট.*(?:নির্দিষ্ট|কমবেশি)|बजट.*(?:तय|फिक्स)/iu,
    options: {
      en: ['Strict maximum', 'Slightly flexible (10–20%)', 'Flexible depending on scope', 'Open to phasing features', 'Not sure yet'],
      bn: ['সর্বোচ্চ সীমা নির্দিষ্ট', 'সামান্য নমনীয় (১০–২০%)', 'কাজের পরিধি অনুযায়ী নমনীয়', 'ধাপে ধাপে করতে রাজি', 'এখনও ঠিক করিনি'],
      hi: ['अधिकतम सीमा तय है', 'थोड़ा लचीला (१०–२०%)', 'काम के हिसाब से लचीला', 'चरणों में बनाने के लिए तैयार', 'अभी तय नहीं है'],
    },
  },
  {
    test: /budget|cost|price|money|বাজেট|খরচ|দাম|টাকা|बजट|खर्च|कीमत|पैसा/iu,
    options: {
      en: ['Under ₹25,000', '₹25,000 – ₹75,000', '₹75,000 – ₹1,50,000', 'Above ₹1,50,000', 'Not sure yet'],
      bn: ['₹২৫,০০০-এর নিচে', '₹২৫,০০০ – ₹৭৫,০০০', '₹৭৫,০০০ – ₹১,৫০,০০০', '₹১,৫০,০০০-এর বেশি', 'এখনও ঠিক করিনি'],
      hi: ['₹२५,००० से कम', '₹२५,००० – ₹७५,०००', '₹७५,००० – ₹१,५०,०००', '₹१,५०,००० से अधिक', 'अभी तय नहीं है'],
    },
  },
  {
    test: /page|পাতা|পেজ|पेज|पन्ने/iu,
    options: {
      en: ['One page', '3–5 pages', '6–10 pages', 'More than 10 pages', 'Not sure yet'],
      bn: ['একটি পাতা', '৩–৫ পাতা', '৬–১০ পাতা', '১০ পাতার বেশি', 'এখনও ঠিক করিনি'],
      hi: ['एक पेज', '३–५ पेज', '६–१० पेज', '१० से ज़्यादा पेज', 'अभी तय नहीं है'],
    },
  },
  {
    test: /order|checkout|payment|cart|buy|অর্ডার|পেমেন্ট|ऑर्डर|पेमेंट|खरीद/iu,
    options: {
      en: ['WhatsApp order', 'Phone call', 'Contact form', 'Online payment', 'Not sure yet'],
      bn: ['হোয়াটসঅ্যাপে অর্ডার', 'ফোন কল', 'কন্টাক্ট ফর্ম', 'অনলাইন পেমেন্ট', 'এখনও ঠিক করিনি'],
      hi: ['व्हाट्सएप ऑर्डर', 'फोन कॉल', 'संपर्क फॉर्म', 'ऑनलाइन पेमेंट', 'अभी तय नहीं है'],
    },
  },
  {
    test: /contact|reach|phone|e-?mail|chat|যোগাযোগ|ইমেইল|ফোন|হোয়াটসঅ্যাপ|संपर्क|ईमेल|फोन|व्हाट्सएप/iu,
    options: {
      en: ['WhatsApp', 'Phone call', 'Email', 'Contact form', 'Not sure yet'],
      bn: ['হোয়াটসঅ্যাপ', 'ফোন কল', 'ইমেইল', 'কন্টাক্ট ফর্ম', 'এখনও ঠিক করিনি'],
      hi: ['व्हाट्सएप', 'फोन कॉल', 'ईमेल', 'संपर्क फॉर्म', 'अभी तय नहीं है'],
    },
  },
  {
    test: /platform|android|iphone|ios|প্ল্যাটফর্ম|অ্যান্ড্রয়েড|আইফোন|ওয়েব|প্রিন্ট|प्लेटफ़ॉर्म|एंड्रॉइड|आईफोन|वेब/iu,
    options: {
      en: ['Android only', 'iPhone only', 'Both Android and iPhone', 'Not sure yet'],
      bn: ['শুধু অ্যান্ড্রয়েড', 'শুধু আইফোন', 'অ্যান্ড্রয়েড ও আইফোন উভয়ই', 'এখনও ঠিক করিনি'],
      hi: ['केवल एंड्रॉइड', 'केवल आईफोन', 'एंड्रॉइड और आईफोन दोनों', 'अभी तय नहीं है'],
    },
  },
  {
    test: /(?<![\p{L}\p{M}\p{N}])(?:style|colou?r|look|design|reference|examples?|screenshots?|লুক|ডিজাইন|স্টাইল|উদাহরণ|রঙ|লোগো|लुक|डिज़ाइन|स्टाइल|उदाहरण|रंग|लोगो)(?![\p{L}\p{M}\p{N}])/iu,
    options: {
      en: ['I will send examples', 'You suggest a style', 'Use my logo colours', 'Not sure yet'],
      bn: ['আমি উদাহরণ পাঠাব', 'আপনি স্টাইল সাজেশন দিন', 'আমার লোগোর রঙ ব্যবহার করুন', 'এখনও ঠিক করিনি'],
      hi: ['मैं उदाहरण भेजूँगा', 'आप स्टाइल सुझाएँ', 'मेरे लोगो के रंग रखें', 'अभी तय नहीं है'],
    },
  },
  {
    test: /(?<![\p{L}\p{M}\p{N}])(?:screens?|user flows?|স্ক্রিন|ফ্লো|स्क्रीन|फ्लो)(?![\p{L}\p{M}\p{N}])/iu,
    options: {
      en: ['3–5 screens', '6–10 screens', 'More than 10 screens', 'Not sure yet'],
      bn: ['৩–৫টি স্ক্রিন', '৬–১০টি স্ক্রিন', '১০টির বেশি স্ক্রিন', 'এখনও ঠিক করিনি'],
      hi: ['३–५ स्क्रीन', '६–१० स्क्रीन', '१० से अधिक स्क्रीन', 'अभी तय नहीं है'],
    },
  },
  {
    test: /log\s?in|account|sign[- ]?in|লগইন|অ্যাকাউন্ট|সাইন আপ|लॉगिन|अकाउंट|साइन अप/iu,
    options: {
      en: ['No login needed', 'Email and password', 'Google sign-in', 'Phone OTP', 'Not sure yet'],
      bn: ['লগইন লাগবে না', 'ইমেইল ও পাসওয়ার্ড', 'গুগল সাইন-ইন', 'ফোন ওটিপি', 'এখনও ঠিক করিনি'],
      hi: ['लॉगिन की ज़रूरत नहीं', 'ईमेल और पासवर्ड', 'गूगल साइन-इन', 'फोन ओटीपी', 'अभी तय नहीं है'],
    },
  },
  {
    test: /domain|hosting|host|ডোমেইন|হোস্টিং|হোস্ট|डोमेन|होस्टिंग/iu,
    options: {
      en: ['I have a domain', 'Set up domain and hosting', 'Not sure yet'],
      bn: ['আমার ডোমেইন আছে', 'ডোমেইন ও হোস্টিং সেটআপ করুন', 'এখনও ঠিক করিনি'],
      hi: ['मेरे पास डोमेन है', 'डोमेन और होस्टिंग सेटअप करें', 'अभी तय नहीं है'],
    },
  },
  {
    test: /content|text|images?|photos?|লেখা|ছবি|লোগো|কনটেন্ট|टेक्स्ट|तस्वीरें|कंटेंट/iu,
    options: {
      en: ['I will send everything', 'You write the content', 'I have some content already', 'Not sure yet'],
      bn: ['আমি সব পাঠিয়ে দেব', 'আপনি কনটেন্ট লিখে দিন', 'কিছু কনটেন্ট আমার কাছে আছে', 'এখনও ঠিক করিনি'],
      hi: ['मैं सब भेज दूँगा', 'आप कंटेंट लिख दें', 'मेरे पास थोड़ा कंटेंट है', 'अभी तय नहीं है'],
    },
  },
  {
    test: /done|finish|accept|approve|sign[- ]?off|সম্পূর্ণ|অনুমোদন|শেষ|पूरा|स्वीकार्य|मंजूरी/iu,
    options: {
      en: ['When all pages work', 'When I approve the design', 'When customers can order', 'Not sure yet'],
      bn: ['সব পাতা ঠিকমতো চললে', 'আমি ডিজাইন অনুমোদন করলে', 'গ্রাহকরা অর্ডার করতে পারলে', 'এখনও ঠিক করিনি'],
      hi: ['जब सभी पेज काम करें', 'जब मैं डिज़ाइन को मंजूरी दूँ', 'जब ग्राहक ऑर्डर कर सकें', 'अभी तय नहीं है'],
    },
  },
  {
    test: /audience|who|customer|user|দর্শক|গ্রাহক|ব্যবহারকারী|कस्टमर|ग्राहक|दर्शक|लोगों/iu,
    options: {
      en: ['Local customers', 'Customers across India', 'Business clients', 'Not sure yet'],
      bn: ['স্থানীয় গ্রাহক', 'সারা ভারতের গ্রাহক', 'ব্যবসায়িক ক্লায়েন্ট', 'এখনও ঠিক করিনি'],
      hi: ['स्थानीय ग्राहक', 'पूरे भारत के ग्राहक', 'बिज़नेस क्लाइंट्स', 'अभी तय नहीं है'],
    },
  },
  {
    test: /channel|instagram|facebook|seo|ads|চ্যানেল|প্রচার|ইনস্টাগ্রাম|ফেসবুক|चैनल|प्रचार|इंस्टाग्राम|फेसबुक/iu,
    options: {
      en: ['Instagram', 'Facebook', 'Google search', 'Email newsletter', 'Not sure yet'],
      bn: ['ইনস্টাগ্রাম', 'ফেসবুক', 'গুগল সার্চ', 'ইমেইল নিউজলেটার', 'এখনও ঠিক করিনি'],
      hi: ['इंस्टाग्राम', 'फेसबुक', 'गूगल सर्च', 'ईमेल न्यूज़लेटर', 'अभी तय नहीं है'],
    },
  },
];

/** Currency-safe options when the client already stated a non-INR currency (never convert or replace with ₹). */
export const BUDGET_PRESERVED_OPTIONS: Record<OutputLang, string[]> = {
  en: ['Keep the exact budget I wrote', 'Flexible by 10–20%', 'Open to phasing features', 'Flexible depending on scope', 'Not sure yet'],
  bn: ['আমি যে বাজেট লিখেছি সেটাই থাকবে', '১০–২০% নমনীয় হতে পারে', 'ধাপে ধাপে করতে রাজি', 'কাজের পরিধি অনুযায়ী নমনীয়', 'এখনও ঠিক করিনি'],
  hi: ['जो बजट मैंने लिखा है वही रहेगा', '१०–२०% लचीला हो सकता है', 'चरणों में बनाने के लिए तैयार', 'काम के हिसाब से लचीला', 'अभी तय नहीं है'],
};
