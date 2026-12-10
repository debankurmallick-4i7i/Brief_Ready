import type { Decision, ProjectType } from './types.js';

const DATE_WORDS = /\b\d{1,2}[\/-]\d{1,2}([\/-]\d{2,4})?\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}(st|nd|rd|th)?\s+(of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bdeadline\b|\bwithin\s+\d+\s*(day|week|month)s?\b|\bin\s+\d+\s*(day|week|month)s?\b|\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|end of)\b/i;

/** Decisions every project needs settled, whatever it is. */
const COMMON: Decision[] = [
  { id: 'deadline', label: 'Deadline', weight: 4, pattern: DATE_WORDS,
    question: 'What exact date does this need to be ready by?' },
  { id: 'done', label: 'Definition of done', weight: 4,
    pattern: /\bdone when\b|\bcomplete when\b|\bacceptance\b|\bsign[- ]?off\b|\bapproved? by\b|\bready when\b|\bsuccess (is|means)\b/i,
    question: 'How will we both know the work is finished and accepted?' },
  { id: 'budget', label: 'Budget', weight: 3,
    pattern: /(₹|\$|€|£|\brs\.?\s*\d|\binr\s*\d|\busd\s*\d|\b\d[\d,.]*\s*(k|lakh|lakhs|crore|usd|inr|rupees|dollars)\b|\bbudget\s*(is|of|:|=)?\s*(around\s+)?(₹|\$|€|£)?\s*\d[\d,.]*)/i,
    question: 'What is your budget, as a number or a range?' },
  { id: 'content_owner', label: 'Who provides the content', weight: 3, deliverable: true,
    pattern: /\b(i|we)\s*(will|'ll|can|shall)?\s*(provide|supply|send|write|share)\b|\byou\s+(write|provide)\b|\balready have\s+(the\s+)?(content|text|logo|images?|copy)\b/i,
    question: 'Who will write and supply the text, images and logo?' },
];

const BY_TYPE: Record<ProjectType, Decision[]> = {
  website: [
    { id: 'pages', label: 'Page count and names', weight: 4, deliverable: true,
      pattern: /\b\d+\s*pages?\b|\bhome\s?page\b|\babout (us )?page\b|\bpricing page\b|\bsingle[- ]page\b|\bone[- ]page\b/i,
      question: 'How many pages, and what is on each?' },
    { id: 'contact_method', label: 'Contact method', weight: 3, deliverable: true,
      pattern: /\bcontact form\b|\be-?mail\b|\bphone\b|\bwhats ?app\b|\bcall\b|\blive chat\b|\bdm\b/i,
      question: 'How should customers reach you: form, phone, email or chat?' },
    { id: 'ordering_method', label: 'Ordering method', weight: 3, deliverable: true,
      pattern: /\border form\b|\bcheckout\b|\bshopping cart\b|\bcart\b|\bonline payment\b|\bupi\b|\bstripe\b|\brazorpay\b|\bpaypal\b|\bcash on delivery\b|\bwhats ?app\b|\b(by|via|on|over)\s+(phone|call|e-?mail)\b|\bphone\s+orders?\b/i,
      question: 'How should customers place an order: phone, WhatsApp, a form, or online payment?' },
    { id: 'style', label: 'Visual style references', weight: 2,
      pattern: /\bcolou?r\b|\bbrand (guide|colou?rs)\b|\blogo\b|\bfigma\b|\bpalette\b|\bfont\b|\blike\s+\S+\.(com|in|io)\b/i,
      question: 'Can you share two or three examples of the look you mean?' },
    { id: 'domain_hosting', label: 'Domain and hosting', weight: 2,
      pattern: /\bdomain\b|\bhosting\b|\bhosted\b|\b\S+\.(com|in|io|org)\b/i,
      question: 'Do you already have a domain and hosting, or do you need them set up?' },
  ],
  mobile_app: [
    { id: 'platforms', label: 'Platforms', weight: 4, deliverable: true,
      pattern: /\bandroid\b|\bios\b|\biphone\b|\bboth platforms\b|\bcross[- ]platform\b/i,
      question: 'Android, iPhone or both?' },
    { id: 'screens', label: 'Screens and flows', weight: 4, deliverable: true,
      pattern: /\b\d+\s*screens?\b|\bhome screen\b|\bflow\b|\bwireframes?\b/i,
      question: 'What are the main screens, and what does the user do on each?' },
    { id: 'accounts', label: 'Login and accounts', weight: 3,
      pattern: /\blog ?in\b|\bsign ?up\b|\baccounts?\b|\bgoogle sign\b|\bno login\b/i,
      question: 'Do users need accounts? If so, how do they sign in?' },
  ],
  software_api: [
    { id: 'inputs_outputs', label: 'Inputs and outputs', weight: 4, deliverable: true,
      pattern: /\binputs?\b|\boutputs?\b|\bcsv\b|\bjson\b|\bformat\b|\bendpoints?\b|\bschema\b/i,
      question: 'What goes in, and what exactly should come out?' },
    { id: 'integrations', label: 'Integrations', weight: 3,
      pattern: /\bintegrat\w+\b|\bstripe\b|\bslack\b|\bwebhook\b|\bthird[- ]party\b|\bgoogle (sheets|drive)\b/i,
      question: 'Which other tools or services must it connect to?' },
    { id: 'deploy', label: 'Where it runs', weight: 2,
      pattern: /\bdeploy\w*\b|\bserver\b|\baws\b|\bvercel\b|\bdocker\b|\blocally\b|\bcloud\b/i,
      question: 'Where should it run, and who maintains it afterwards?' },
  ],
  design: [
    { id: 'formats', label: 'File formats and sizes', weight: 3, deliverable: true,
      pattern: /\bpng\b|\bpdf\b|\bsvg\b|\bprint\b|\ba[3-5]\b|\b\d+\s*x\s*\d+\b|\bpx\b/i,
      question: 'Which file formats and sizes do you need?' },
    { id: 'brand_assets', label: 'Brand assets', weight: 3,
      pattern: /\blogo\b|\bbrand guide\b|\bcolou?rs?\b|\bfonts?\b|\bguidelines?\b/i,
      question: 'Do you have a logo, colours and fonts I must follow?' },
    { id: 'revisions', label: 'Number of revisions', weight: 2,
      pattern: /\brevisions?\b|\brounds? of\b|\biterations?\b/i,
      question: 'How many rounds of changes are included?' },
  ],
  marketing: [
    { id: 'channels', label: 'Channels', weight: 4, deliverable: true,
      pattern: /\binstagram\b|\bfacebook\b|\blinkedin\b|\byoutube\b|\bgoogle ads\b|\bnewsletter\b|\bseo\b|\btwitter\b|\btiktok\b/i,
      question: 'Which channels should this run on?' },
    { id: 'audience', label: 'Target audience', weight: 4,
      pattern: /\baudience\b|\btarget (customers|market)\b|\baged?\s*\d+\b|\bdemographic\b|\bstudents\b|\bfounders\b/i,
      question: 'Who exactly are you trying to reach?' },
    { id: 'kpi', label: 'Goal and measure', weight: 3,
      pattern: /\bgoals?\b|\bkpis?\b|\bleads?\b|\bsales\b|\bfollowers\b|\bconversions?\b|\breach\b/i,
      question: 'What result would make this a success, as a number?' },
  ],
  generic: [
    { id: 'audience', label: 'Who it is for', weight: 3,
      pattern: /\busers?\b|\bcustomers?\b|\baudience\b|\bstudents\b|\bteam\b/i,
      question: 'Who will use the result, and what do they need to do with it?' },
    { id: 'platform', label: 'Where it will be used', weight: 3,
      pattern: /\bweb\b|\bmobile\b|\bdesktop\b|\bwhats ?app\b|\bprint\b|\bonline\b/i,
      question: 'Where will it be used: web, mobile, print or something else?' },
  ],
};

export function checklistFor(type: ProjectType): Decision[] {
  const typed = BY_TYPE[type] ?? [];
  const typedIds = new Set(typed.map((d) => d.id));
  return [...typed, ...COMMON.filter((d) => !typedIds.has(d.id))];
}
