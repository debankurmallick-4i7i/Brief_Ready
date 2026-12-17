import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';
import { analyze, buildView } from '../shared/pipeline.js';
import { encodeAskLink } from '../shared/clarifyLink.js';

export interface PlaywrightAxeViolation {
  id: string;
  impact: string | null | undefined;
  description: string;
  help: string;
  nodes: { target: string[]; failureSummary?: string }[];
}

export interface PlaywrightScreenAudit {
  screen: string;
  theme: 'light' | 'dark';
  viewport: 'desktop' | 'mobile';
  overflowPx: number;
  violations: PlaywrightAxeViolation[];
}

async function launchBrowser(): Promise<Browser> {
  const candidates: { channel?: 'chrome' | 'msedge'; executablePath?: string }[] = [
    { channel: 'chrome' },
    { channel: 'msedge' },
  ];
  const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  if (existsSync(chromeExe)) {
    candidates.unshift({ executablePath: chromeExe });
  }
  for (const opts of candidates) {
    try {
      return await chromium.launch({ ...opts, headless: true });
    } catch {
      /* try next browser candidate */
    }
  }
  throw new Error('Could not launch Chrome or Edge via playwright-core.');
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme: theme });
  await page.evaluate((t) => {
    localStorage.setItem('briefready_theme', t);
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.style.colorScheme = t;
  }, theme);
  await page.waitForTimeout(200);
}

async function auditScreen(
  page: Page,
  screen: string,
  theme: 'light' | 'dark',
  viewport: 'desktop' | 'mobile',
): Promise<PlaywrightScreenAudit> {
  await page.waitForTimeout(350);
  const overflowPx = await page.evaluate(
    () => Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  return {
    screen,
    theme,
    viewport,
    overflowPx,
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      help: v.help,
      nodes: v.nodes.map((n) => ({
        target: n.target.map((t) => String(t)),
        failureSummary: n.failureSummary,
      })),
    })),
  };
}

async function runFlowForTheme(baseUrl: string, browser: Browser, theme: 'light' | 'dark'): Promise<PlaywrightScreenAudit[]> {
  const audits: PlaywrightScreenAudit[] = [];
  const sampleReq =
    'Build a modern bakery website. Cakes at Rs 500 each, budget is Rs 20,000. Need it before Diwali.';

  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: theme });
  await context.addInitScript((t) => {
    localStorage.setItem('briefready_theme', t);
    sessionStorage.clear();
  }, theme);

  const page = await context.newPage();

  // 1. Intro screen
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.brand-intro', { timeout: 10000 });
  await setTheme(page, theme);
  audits.push(await auditScreen(page, 'Intro', theme, 'desktop'));

  // 2. RequestInput
  await page.locator('.brand-intro button').click();
  await page.waitForSelector('#req', { timeout: 10000 });
  await page.fill('#req', sampleReq);
  audits.push(await auditScreen(page, 'RequestInput', theme, 'desktop'));

  // 3. StyleCatalog + StyleAttachments
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForSelector('#image-upload', { state: 'attached', timeout: 10000 });
  audits.push(await auditScreen(page, 'StyleCatalog+Attachments', theme, 'desktop'));

  // 4. AboutYou (select Phone or WhatsApp to exercise optional phone field too)
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.waitForSelector('#about-name', { timeout: 10000 });
  await page.fill('#about-name', 'Priya');
  const phoneRadio = page.locator('label', { hasText: 'Phone or WhatsApp' }).first();
  if (await phoneRadio.count()) {
    await phoneRadio.click();
  }
  audits.push(await auditScreen(page, 'AboutYou', theme, 'desktop'));

  // 5. QuestionsPanel
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForSelector('#panel-questions', { timeout: 30000 });
  audits.push(await auditScreen(page, 'QuestionsPanel', theme, 'desktop'));

  // 6. Review + Original + RealityCheck + TrustReport (expanded RealityCheck details)
  await page.locator('#tab-review').click();
  await page.waitForSelector('#panel-review', { timeout: 10000 });
  const rcDetails = page.locator('#panel-review details summary').first();
  if (await rcDetails.count()) {
    await rcDetails.click();
  }
  audits.push(await auditScreen(page, 'Review+Original+Reality+Trust', theme, 'desktop'));

  // 7. BriefEditor + TrustReport (expanded Structured summary)
  await page.locator('#tab-brief').click();
  await page.waitForSelector('#panel-brief', { timeout: 10000 });
  const summaryDetails = page.locator('#panel-brief details summary').first();
  if (await summaryDetails.count()) {
    await summaryDetails.click();
  }
  audits.push(await auditScreen(page, 'BriefEditor+Trust', theme, 'desktop'));

  // Mobile 360px layout + axe checks
  await page.setViewportSize({ width: 360, height: 844 });
  audits.push(await auditScreen(page, 'BriefEditor+Trust (360px)', theme, 'mobile'));
  await page.locator('#tab-review').click();
  await page.waitForSelector('#panel-review', { timeout: 10000 });
  audits.push(await auditScreen(page, 'Review+Original+Reality+Trust (360px)', theme, 'mobile'));
  await page.locator('#tab-questions').click();
  await page.waitForSelector('#panel-questions', { timeout: 10000 });
  audits.push(await auditScreen(page, 'QuestionsPanel (360px)', theme, 'mobile'));

  await context.close();

  // 8. ClarifyClientPage (#c=...) on mobile 360px and desktop 1366px
  const state = await analyze(sampleReq);
  const view = buildView(state);
  const askHash = await encodeAskLink({
    askId: 'axe01',
    projectType: state.projectType,
    projectTitle: 'Bakery website questions',
    lang: 'en',
    questions: view.questions,
    optionsByQuestion: {},
    original: sampleReq,
    includeOriginal: true,
  });

  const clarifyCtx = await browser.newContext({ viewport: { width: 360, height: 844 }, colorScheme: theme });
  await clarifyCtx.addInitScript((t) => {
    localStorage.setItem('briefready_theme', t);
    sessionStorage.clear();
  }, theme);
  const clarifyPage = await clarifyCtx.newPage();
  await clarifyPage.goto(`${baseUrl}#c=${askHash}`, { waitUntil: 'domcontentloaded' });
  await clarifyPage.waitForSelector('main', { timeout: 10000 });
  await clarifyPage.waitForTimeout(500);
  await setTheme(clarifyPage, theme);
  audits.push(await auditScreen(clarifyPage, 'ClarifyClientPage (360px)', theme, 'mobile'));
  await clarifyPage.setViewportSize({ width: 1366, height: 768 });
  audits.push(await auditScreen(clarifyPage, 'ClarifyClientPage', theme, 'desktop'));
  await clarifyCtx.close();

  return audits;
}

async function main() {
  const baseUrl = process.env.AXE_URL ?? 'http://localhost:5173/';
  const browser = await launchBrowser();
  try {
    const light = await runFlowForTheme(baseUrl, browser, 'light');
    const dark = await runFlowForTheme(baseUrl, browser, 'dark');
    const all = [...light, ...dark];

    let totalViolations = 0;
    let totalOverflow = 0;
    for (const a of all) {
      totalViolations += a.violations.length;
      if (a.overflowPx > 0) totalOverflow++;
      console.log(
        `[${a.theme.toUpperCase()}] ${a.screen} (${a.viewport}): ${a.violations.length} violations, overflow=${a.overflowPx}px`,
      );
      for (const v of a.violations) {
        console.log(`  - [${v.impact ?? 'unknown'}] ${v.id}: ${v.help} (${v.nodes.length} nodes)`);
        for (const n of v.nodes.slice(0, 8)) {
          console.log(`      target: ${n.target.join(' ')}`);
          if (n.failureSummary) {
            console.log(`      summary: ${n.failureSummary.replace(/\s+/g, ' ')}`);
          }
        }
      }
    }
    console.log(`\nTOTAL AUDITS: ${all.length} | TOTAL VIOLATION GROUPS: ${totalViolations} | OVERFLOWS: ${totalOverflow}`);
    if (totalViolations > 0 || totalOverflow > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
