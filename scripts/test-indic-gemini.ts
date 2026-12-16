import { ensureLocalEnv } from '../api/_limit.js';
import { createInitialAboutInfo } from '../shared/about.js';
import { aiProvider, callModel, generateWrittenBrief, hasAiKey } from '../shared/ai.js';
import { writtenBriefDraftSchema } from '../shared/briefSchema.js';
import { verifyWrittenBriefDraft } from '../shared/briefVerify.js';
import { geminiModel } from '../shared/gemini.js';
import { analyze, buildView } from '../shared/pipeline.js';
import { findQuote } from '../shared/quote.js';

const INDIC_SAMPLES: { id: string; lang: 'bn' | 'hi'; text: string }[] = [
  {
    id: 'bn1',
    lang: 'bn',
    text: 'আমার বেকারির জন্য একটি আধুনিক ওয়েবসাইট তৈরি করতে চাই। গ্রাহকরা কেক অর্ডার করতে পারবে। কাজটি তাড়াতাড়ি দরকার।',
  },
  {
    id: 'bn2',
    lang: 'bn',
    text: 'আমাদের দোকানের জন্য একটি সহজ Android এবং iOS মোবাইল অ্যাপ বানাতে চাই। কম বাজেটে আর জলদি করে দিন।',
  },
  {
    id: 'bn3',
    lang: 'bn',
    text: 'আমাদের ৫ পাতার ওয়েবসাইট ও অনলাইন পেমেন্ট দরকার। বাজেট ₹২০,০০০ টাকা এবং তারিখ ২০ ডিসেম্বর।',
  },
  {
    id: 'hi1',
    lang: 'hi',
    text: 'मुझे मेरी क्लिनिक के लिए ५ पेज की सुंदर वेबसाइट बनवानी है। ग्राहक व्हाट्सएप पर संपर्क कर सकें। बजट १५,००० रुपये है और डेडलाइन २० दिसंबर है।',
  },
  {
    id: 'hi2',
    lang: 'hi',
    text: 'मेरी मिठाई की दुकान के लिए एक website बनवानी है जो यूज़र्स के लिए बहुत आसान हो। ग्राहक WhatsApp या UPI से ऑर्डर कर सकें। दिवाली से पहले मिल जाए।',
  },
  {
    id: 'hi3',
    lang: 'hi',
    text: 'हमारी किताबों की दुकान के लिए एक ई-कॉमर्स वेबसाइट बना दो। ग्राहक ऑनलाइन पेमेंट और कार्ट से खरीद सकें। बजट ₹२५,००० है और १० दिनों में चाहिए।',
  },
];

async function main() {
  ensureLocalEnv();
  if (!hasAiKey()) {
    console.error('No active AI key configured in .env.local / environment.');
    process.exit(1);
  }

  console.log(`Provider: ${aiProvider()} | Model: ${geminiModel()}`);

  let failures = 0;
  for (const sample of INDIC_SAMPLES) {
    console.log(`\n=== ${sample.id} (${sample.lang}) ===`);
    let modelError: string | null = null;
    const state = await analyze(sample.text, async (text, hints) => {
      try {
        return await callModel(text, hints);
      } catch (err) {
        modelError = err instanceof Error ? err.message : 'Unknown provider error';
        throw err;
      }
    });
    const view = buildView(state);
    const quoteMisses = view.confirmed.filter((i) => !i.quote || findQuote(state.original, i.quote) === null);
    const demoted = state.items.filter((i) => Boolean(i.demotedReason));

    console.log(
      `analyze mode=${state.mode}, projectType=${state.projectType}, outputLang=${state.outputLang}, confirmed=${view.confirmed.length}, unclear=${view.unclear.length}, missing=${view.missing.length}`,
    );
    if (modelError) {
      failures++;
      console.log(`  analyze error: ${modelError}`);
    }
    if (state.mode !== 'ai') {
      console.log(`  fell back to rules: ${state.notice}`);
    }
    if (quoteMisses.length > 0) {
      failures++;
      console.log(`  quote lookup misses (${quoteMisses.length}):`, quoteMisses.map((i) => i.quote));
    }
    if (demoted.length > 0) {
      console.log(
        `  demoted items (${demoted.length}):`,
        demoted.map((i) => ({ quote: i.quote, claim: i.claim, reason: i.demotedReason })),
      );
    }
    console.log('  confirmed quotes:', view.confirmed.map((i) => i.quote));
    console.log('  sample question:', view.questions[0]?.text ?? '(none)');

    // Also test AI written brief + briefVerify check
    const about = { ...createInitialAboutInfo(sample.text), name: sample.lang === 'bn' ? 'প্রিয়া' : 'रोहित' };
    try {
      const rawBrief = await generateWrittenBrief({
        original: state.original,
        projectType: state.projectType,
        view,
        about,
        chosen: null,
        outputLang: state.outputLang,
      });
      const parsed = writtenBriefDraftSchema.safeParse(rawBrief);
      if (!parsed.success) {
        failures++;
        console.log('  write-brief schema check FAILED');
      } else {
        const verified = verifyWrittenBriefDraft(parsed.data, {
          original: state.original,
          view,
          about,
        });
        console.log(`  write-brief schema=ok, briefVerify=${verified.ok ? 'PASS' : `FAIL (${verified.reason})`}`);
        if (!verified.ok) failures++;
      }
    } catch (err) {
      failures++;
      console.log(`  write-brief error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  console.log(`\nDone. Failure count: ${failures}`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Live check crashed.');
  process.exit(1);
});
