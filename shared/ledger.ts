import { classifySentenceCertainty } from './fallback.js';
import { detectSentenceLanguage, LEXICON } from './lexicon.js';
import { segment } from './segment.js';
import type { Item, LedgerEntry, StatementCertainty } from './types.js';

type TopicKey = 'contact_method' | 'ordering_method' | 'platforms' | 'pages' | 'budget' | 'deadline';

function detectLedgerTopic(text: string): TopicKey | undefined {
  const nfc = text.normalize('NFC');
  if (/(?<![\p{L}\p{M}\p{N}])(?:contact|reach|e-?mail|phone|whats ?app|call|dm|যোগাযোগ|ই-?মেইল|ফোন|হোয়াটসঅ্যাপ|संपर्क|ई-?मेल|फोन|व्हाट्सएप)(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'contact_method';
  }
  if (/(?<![\p{L}\p{M}\p{N}])(?:online\s+payments?|payments?|checkout|cod|cash\s+on\s+delivery|upi|razorpay|stripe|পেমেন্ট|ক্যাশ\s+অন\s+ডেলিভারি|पेमेंट|कैश\s+ऑन\s+डिलीवरी)(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'ordering_method';
  }
  if (/(?<![\p{L}\p{M}\p{N}])(?:android|ios|iphone|ipad|both platforms|cross[- ]platform|অ্যান্ড্রয়েড|আইওএস|আইফোন|एंड्रॉइड|आईओएस|आईफोन)(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'platforms';
  }
  if (/(?<![\p{L}\p{M}\p{N}])(?:single[- ]page|one[- ]page|[\d০-৯०-९]+\s*(?:pages?|পাতা|পেজ|पेज|पन्ने))(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'pages';
  }
  if (/(?<![\p{L}\p{M}\p{N}])(?:budget|বাজেট|बजट|₹|\$|rs\.?)(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'budget';
  }
  if (/(?<![\p{L}\p{M}\p{N}])(?:deadline|within\s+\d+|in\s+\d+\s*(?:day|week|month)s?|ডেডলাইন|डेडलाइन)(?![\p{L}\p{M}\p{N}])/iu.test(nfc)) {
    return 'deadline';
  }
  return undefined;
}

const COD_CLAUSE_RE = /(?:,\s*|\bbut\s+)((?:cod|cash\s+on\s+delivery)(?:\s+only)?)\b/iu;

function channelTokens(text: string): Set<string> {
  const nfc = text.normalize('NFC');
  const set = new Set<string>();
  if (/\be-?mail\b|ই-?মেইল|ई-?मेल/iu.test(nfc)) set.add('email');
  if (/\bwhats ?app\b|হোয়াটসঅ্যাপ|व्हाट्सऐ?प|व्हाट्सएप/iu.test(nfc)) set.add('whatsapp');
  if (/\bonline\s+payment|\brazorpay|\bstripe|\bupi\b|অনলাইন\s*পেমেন্ট|ऑनलाइन\s*पेमेंट/iu.test(nfc)) {
    set.add('online_payment');
  }
  if (/\bcod\b|\bcash\s+on\s+delivery\b|ক্যাশ\s+অন\s+ডেলিভারি|कैश\s+ऑन\s+डिलीवरी/iu.test(nfc)) {
    set.add('cod');
  }
  if (/\bandroid\b|অ্যান্ড্রয়েড|एंड्रॉइड/iu.test(nfc)) set.add('android');
  if (/\bios\b|\biphone\b|আইওএস|আইফোন|आईओएस|आईफोन/iu.test(nfc)) set.add('ios');
  return set;
}

function setsDisjoint(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  for (const x of a) if (b.has(x)) return false;
  return true;
}

function decisionIdForItem(item: Item): TopicKey | undefined {
  if (
    item.decisionId === 'contact_method' ||
    item.decisionId === 'ordering_method' ||
    item.decisionId === 'platforms' ||
    item.decisionId === 'pages' ||
    item.decisionId === 'budget' ||
    item.decisionId === 'deadline'
  ) {
    return item.decisionId;
  }
  return detectLedgerTopic(`${item.quote ?? ''} ${item.claim}`);
}

/**
 * Ordered statement ledger & supersession resolver (P1.1):
 * - Ordered replacements ("Actually, make it WhatsApp instead") supersede earlier firm statements.
 * - Extensions ("Only Android" -> "also iPhone") merge into multi-value compatibility without false contradiction.
 * - Exclusions ("online payment" -> "no online payment, COD only") supersede earlier positive demand & confirm COD.
 * - Tentative later statements never supersede firm earlier ones; instead emit an unresolved conflict.
 * - Incompatible firm statements with no ordering marker remain unresolved Contradictions.
 */
export function applyStatementLedger(
  original: string,
  items: Item[],
): { items: Item[]; ledger: LedgerEntry[] } {
  const sentences = segment(original);
  const ledger: LedgerEntry[] = sentences.map((s, index) => {
    const certainty: StatementCertainty = classifySentenceCertainty(s.text);
    const topic = detectLedgerTopic(s.text);
    const hasReplace = LEXICON.supersession.test(s.text);
    const hasExtend = LEXICON.extension.test(s.text);
    let relation: LedgerEntry['relation'] = 'initial';
    if (certainty === 'excluded') relation = 'exclude';
    else if (hasReplace) relation = 'replace';
    else if (hasExtend) relation = 'extend';

    return {
      index,
      text: s.text,
      quote: s.text.replace(/[.!?\u0964\u0965]+$/, '').trim(),
      start: s.start,
      end: s.end,
      lang: detectSentenceLanguage(s.text),
      certainty,
      topic,
      relation,
    };
  });

  const updated = items.map((it) => ({ ...it }));

  // Handle "no online payment, COD only" (split excluded online payment + confirmed COD replacement)
  for (let i = 0; i < updated.length; i++) {
    const it = updated[i];
    if (it.certainty === 'excluded' && it.quote && COD_CLAUSE_RE.test(it.quote)) {
      const m = it.quote.match(COD_CLAUSE_RE);
      if (m && m[1]) {
        const codQuote = m[1].trim();
        const codOffset = it.quote.indexOf(codQuote);
        const start = it.start !== null && codOffset >= 0 ? it.start + codOffset : null;
        const end = start !== null ? start + codQuote.length : null;
        const cleanExcluded = it.quote.replace(COD_CLAUSE_RE, '').trim();
        if (cleanExcluded) {
          it.claim = `Excluded: ${cleanExcluded}`;
        }
        const codAlready = updated.some(
          (x) => x.label === 'confirmed' && /\b(?:cod|cash\s+on\s+delivery)\b/iu.test(`${x.quote ?? ''} ${x.claim}`),
        );
        if (!codAlready) {
          updated.push({
            id: '',
            label: 'confirmed',
            category: 'feature',
            claim: codQuote,
            quote: codQuote,
            start,
            end,
            decisionId: 'ordering_method',
            certainty: 'confirmed',
            source: 'fallback',
          });
        }
      }
    }
  }

  // Group items by ledger index via span position
  const sentenceOfItem = (item: Item): number => {
    if (item.start === null) return ledger.length;
    const found = ledger.findIndex((e) => item.start! >= e.start && item.start! <= e.end);
    return found >= 0 ? found : ledger.length;
  };

  // Reconcile per topic in source order
  const topics: TopicKey[] = ['contact_method', 'ordering_method', 'platforms', 'pages', 'budget', 'deadline'];
  const extraConflicts: Item[] = [];

  for (const topic of topics) {
    const topicIndices = ledger
      .map((e, idx) => (e.topic === topic ? idx : -1))
      .filter((idx) => idx >= 0);
    if (topicIndices.length < 2) continue;

    for (let k = 1; k < topicIndices.length; k++) {
      const earlierIdx = topicIndices[k - 1];
      const laterIdx = topicIndices[k];
      const earlier = ledger[earlierIdx];
      const later = ledger[laterIdx];
      const earlierChannels = channelTokens(earlier.text);
      const laterChannels = channelTokens(later.text);

      // Case A: Extension ("Only Android" -> "also iPhone" / "dutotei")
      const isPlatformExtend =
        topic === 'platforms' &&
        later.certainty === 'confirmed' &&
        (later.relation === 'extend' || (laterChannels.size > 0 && setsDisjoint(earlierChannels, laterChannels) && !LEXICON.supersession.test(later.text)));

      if (isPlatformExtend && !LEXICON.supersession.test(later.text)) {
        later.relation = 'extend';
        // Remove false contradiction between Android and iPhone if both are positive extensions
        continue;
      }

      // Case B: Tentative later cannot supersede a firm earlier statement -> unresolved conflict
      const earlierFirm = earlier.certainty === 'confirmed';
      const laterTentative =
        later.certainty === 'tentative_preference' || later.certainty === 'possible_future';
      if (earlierFirm && laterTentative && (later.relation === 'replace' || setsDisjoint(earlierChannels, laterChannels))) {
        later.relation = 'conflict';
        extraConflicts.push({
          id: '',
          label: 'unclear',
          category: 'constraint',
          decisionId: topic,
          claim: `Unresolved conflict: firm "${earlier.quote}" vs tentative "${later.quote}"`,
          quote: later.quote,
          start: later.start,
          end: later.end,
          question: `You first wrote "${earlier.quote}" and later tentatively added "${later.quote}" — should we keep the earlier decision or switch?`,
          certainty: 'tentative_preference',
          source: 'rules',
        });
        continue;
      }

      // Case C: Ordered replacement or explicit exclusion supersedes earlier firm item
      const isReplacement =
        (later.certainty === 'confirmed' && later.relation === 'replace') ||
        (later.certainty === 'excluded' && earlier.certainty === 'confirmed');

      if (isReplacement) {
        earlier.supersededByIndex = laterIdx;
        earlier.certainty = 'superseded';
        later.supersedesIndex = earlierIdx;

        for (const it of updated) {
          if (sentenceOfItem(it) === earlierIdx && decisionIdForItem(it) === topic && it.label === 'confirmed') {
            it.label = 'unclear';
            it.certainty = 'superseded';
            it.question = undefined;
            it.demotedReason = `Superseded by later statement: "${later.quote}"`;
          }
        }
        // Remove any generic payment contradiction generated by merge/verify when supersession/COD resolved it cleanly
        if (topic === 'ordering_method') {
          for (let j = updated.length - 1; j >= 0; j--) {
            if (
              updated[j].decisionId === 'ordering_method' &&
              updated[j].label === 'unclear' &&
              /contradiction/i.test(updated[j].claim)
            ) {
              updated.splice(j, 1);
            }
          }
        }
        continue;
      }

      // Case D: Two incompatible firm statements with NO ordering/replacement/extension marker
      if (
        earlierFirm &&
        later.certainty === 'confirmed' &&
        setsDisjoint(earlierChannels, laterChannels) &&
        later.relation !== 'extend'
      ) {
        later.relation = 'conflict';
        const alreadyFlagged = updated.some(
          (x) => decisionIdForItem(x) === topic && x.label === 'unclear' && /contradiction|conflict/i.test(x.claim),
        );
        if (!alreadyFlagged) {
          extraConflicts.push({
            id: '',
            label: 'unclear',
            category: 'constraint',
            decisionId: topic,
            claim: `Contradiction: "${earlier.quote}" vs "${later.quote}"`,
            quote: later.quote,
            start: later.start,
            end: later.end,
            question: `You wrote both "${earlier.quote}" and "${later.quote}" — which one should apply?`,
            source: 'rules',
          });
        }
      }
    }
  }

  // Also demote earlier AI/rule payment contradiction item if a later statement on ordering_method excluded it + replaced with COD
  const hasSupersededOrdering = ledger.some(
    (e) => e.topic === 'ordering_method' && e.supersededByIndex !== undefined,
  );
  if (hasSupersededOrdering) {
    for (let j = updated.length - 1; j >= 0; j--) {
      if (
        updated[j].label === 'unclear' &&
        /contradiction on payment/i.test(updated[j].claim)
      ) {
        updated.splice(j, 1);
      }
    }
  }

  const finalItems = [...updated, ...extraConflicts]
    .sort((a, b) => (a.start ?? 1e9) - (b.start ?? 1e9))
    .map((it, n) => ({ ...it, id: `i${n + 1}` }));

  return { items: finalItems, ledger };
}
