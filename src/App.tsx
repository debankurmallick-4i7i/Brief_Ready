import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialAboutInfo, inferContactFromRequest, type AboutInfo } from '../shared/about';
import type { StyleChoiceSummary, WrittenBrief } from '../shared/writtenBrief';
import type { AnalysisState, OutputLang, Question } from '../shared/types';
import { analyzeRequest, requestQuestionOptions, requestWrittenBrief } from './lib/api';
import type { ResultsHelpers } from './lib/resultsHelpers';
import type { ImageAttachment } from './lib/images';
import type { MergeFeedback } from './components/QuestionsPanel';
import { useLiveFx, usePageScrollFx } from './lib/effects';
import { RequestInput } from './components/RequestInput';
import { AlertIcon, CheckCircleIcon } from './components/Icons';
import { LiquidPour, PondRipples } from './components/fx/ScrollFx';
import { ShatterOverlay } from './components/fx/ShatterOverlay';
import type { StylePlatform } from './components/StyleCatalog';
import type { StylePick } from './lib/styleCatalog';

const loadStyleCatalog = () => import('./components/StyleCatalog').then((m) => ({ default: m.StyleCatalog }));
const loadStyleAttachments = () => import('./components/StyleAttachments').then((m) => ({ default: m.StyleAttachments }));
const loadAboutYou = () => import('./components/AboutYou').then((m) => ({ default: m.AboutYou }));
const loadQuestionsPanel = () => import('./components/QuestionsPanel').then((m) => ({ default: m.QuestionsPanel }));
const loadReviewPanel = () => import('./components/ReviewPanel').then((m) => ({ default: m.ReviewPanel }));
const loadOriginalPanel = () => import('./components/OriginalPanel').then((m) => ({ default: m.OriginalPanel }));
const loadBriefEditor = () => import('./components/BriefEditor').then((m) => ({ default: m.BriefEditor }));
const loadRealityCheckPanel = () => import('./components/RealityCheckPanel').then((m) => ({ default: m.RealityCheckPanel }));
const loadClarifyClientPage = () => import('./components/ClarifyClientPage').then((m) => ({ default: m.ClarifyClientPage }));
const loadMicButton = () => import('./components/MicButton');
const loadResultsHelpers = () => import('./lib/resultsHelpers').then((m) => m.resultsHelpers);

const StyleCatalog = lazy(loadStyleCatalog);
const StyleAttachments = lazy(loadStyleAttachments);
const AboutYou = lazy(loadAboutYou);
const QuestionsPanel = lazy(loadQuestionsPanel);
const ReviewPanel = lazy(loadReviewPanel);
const OriginalPanel = lazy(loadOriginalPanel);
const BriefEditor = lazy(loadBriefEditor);
const RealityCheckPanel = lazy(loadRealityCheckPanel);
const ClarifyClientPage = lazy(loadClarifyClientPage);

function StageFallback() {
  return (
    <div
      role="status"
      aria-label="Loading section"
      className="space-y-3 rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm"
    >
      <div className="h-5 w-40 animate-pulse rounded bg-slate-200/80" />
      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
    </div>
  );
}

type ResultTab = 'questions' | 'review' | 'brief';
const tabOrder: ResultTab[] = ['questions', 'review', 'brief'];
const DRAFT_KEY = 'briefready:draft';

function loadDraft(): string {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? '';
  } catch {
    return '';
  }
}

export default function App() {
  const [draftText, setDraftText] = useState<string>(loadDraft);
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [state, setState] = useState<AnalysisState | null>(null);
  const [history, setHistory] = useState<AnalysisState[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('questions');
  const [tabDirection, setTabDirection] = useState<'forward' | 'back'>('forward');
  const [manualEdits, setManualEdits] = useState<Record<string, string[]>>({});
  const [staleEditedIds, setStaleEditedIds] = useState<Set<string>>(() => new Set());
  const [confirmingNew, setConfirmingNew] = useState(false);
  const [shatter, setShatter] = useState(0);
  const [chosen, setChosen] = useState<{ style: StylePick; platform: StylePlatform } | null>(null);
  const [styleNotes, setStyleNotes] = useState('');
  const [browsingStyles, setBrowsingStyles] = useState(true);
  const styleNext = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (chosen && !browsingStyles) {
      styleNext.current?.focus({ preventScroll: true });
      styleNext.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [chosen, browsingStyles]);
  const [intake, setIntake] = useState<'intro' | 'request' | 'styles' | 'about'>('intro');
  const [about, setAbout] = useState<AboutInfo>(() => createInitialAboutInfo(''));
  const [aboutTouched, setAboutTouched] = useState(false);
  const [imageWorking, setImageWorking] = useState(false);
  const revealIntake = useCallback(() => {
    setShatter((n) => n + 1);
    setIntake('request');
  }, []);
  useEffect(() => {
    if (intake !== 'intro') return;
    const timer = window.setTimeout(() => revealIntake(), 2550);
    const preloadTimer = window.setTimeout(() => {
      void loadStyleCatalog();
      void loadStyleAttachments();
      void loadAboutYou();
      void loadQuestionsPanel();
      void loadReviewPanel();
      void loadOriginalPanel();
      void loadBriefEditor();
      void loadRealityCheckPanel();
      void loadMicButton();
    }, 350);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(preloadTimer);
    };
  }, [intake, revealIntake]);
  const [answerOptions, setAnswerOptions] = useState<Record<string, string[]>>({});
  const [questionRound, setQuestionRound] = useState<Question[]>([]);
  const [writtenBrief, setWrittenBrief] = useState<WrittenBrief | null>(null);
  const [writtenBriefText, setWrittenBriefText] = useState('');
  const [writtenBriefBusy, setWrittenBriefBusy] = useState(false);
  const [writtenBriefEdited, setWrittenBriefEdited] = useState(false);
  const [writtenBriefKey, setWrittenBriefKey] = useState<string | null>(null);
  const briefGenId = useRef(0);
  const [resultsHelpers, setResultsHelpers] = useState<ResultsHelpers | null>(null);
  const [outputLang, setOutputLang] = useState<OutputLang>('en');
  const [hourlyRate, setHourlyRate] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState('');
  const [includeRealityInBrief, setIncludeRealityInBrief] = useState(false);
  const [focusQuestionId, setFocusQuestionId] = useState<string | null>(null);
  const [clarifyHash, setClarifyHash] = useState<string | null>(() =>
    typeof window !== 'undefined' && /(?:^|[#?&])c=/.test(window.location.hash) ? window.location.hash : null,
  );
  const [mergeBusy, setMergeBusy] = useState(false);
  const mergeBusyRef = useRef(false);
  const [mergeFeedback, setMergeFeedback] = useState<MergeFeedback | null>(null);

  useEffect(() => {
    const syncHash = () => {
      if (typeof window === 'undefined') return;
      if (/(?:^|[#?&])c=/.test(window.location.hash)) {
        setClarifyHash(window.location.hash);
      } else {
        setClarifyHash(null);
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const live = useLiveFx();
  usePageScrollFx();

  // Lazy non-blocking font load for Bengali/Devanagari only when Indic script or output language is used.
  useEffect(() => {
    if (outputLang === 'en' && !/[\u0900-\u09FF]/.test(draftText) && !/[\u0900-\u09FF]/.test(state?.original ?? '')) {
      return;
    }
    if (typeof document === 'undefined' || document.getElementById('indic-fonts')) return;
    const link = document.createElement('link');
    link.id = 'indic-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }, [outputLang, draftText, state?.original]);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, draftText);
    } catch {
      /* sessionStorage unavailable */
    }
  }, [draftText]);

  const designRefImages = useMemo(
    () => images.filter((img) => img.role === 'design_reference'),
    [images],
  );

  const effectiveState = useMemo(
    () => (state ? { ...state, outputLang } : null),
    [state, outputLang],
  );

  const view = useMemo(
    () => (effectiveState && resultsHelpers ? resultsHelpers.buildView(effectiveState, outputLang) : null),
    [effectiveState, outputLang, resultsHelpers],
  );
  const editedIds = useMemo(() => new Set(Object.keys(manualEdits)), [manualEdits]);
  const sections = useMemo(() => {
    const generated = [...(view?.brief.sections ?? [])];
    if (chosen || styleNotes.trim()) {
      const styleLines: string[] = [];
      if (chosen) {
        const platformName = chosen.platform === 'apk' ? 'Android app (APK)' : 'Website';
        styleLines.push(
          `Style: ${chosen.style.name}`,
          `Build as: ${platformName}`,
          `Colours: ${chosen.style.palette.join(', ')}`,
          ...(chosen.style.fonts ? [`Fonts: ${chosen.style.fonts}`] : []),
        );
      }
      if (styleNotes.trim()) {
        styleLines.push(`Notes: ${styleNotes.trim()}`);
      }
      generated.push({
        id: 'style',
        title: 'Visual style chosen',
        lines: styleLines,
      });
    }
    return resultsHelpers ? resultsHelpers.mergeBriefSections(generated, manualEdits) : generated;
  }, [view, manualEdits, chosen, styleNotes, resultsHelpers]);

  const originalText = state?.original ?? '';
  const openByTarget = new Map(
    (view?.questions ?? []).map((open) => [
      open.targetItemId ? `i:${open.targetItemId}` : `d:${open.targetDecisionId}`,
      open,
    ]),
  );
  const roundQuestions = questionRound
    .map((q) => {
      const key = q.targetItemId ? `i:${q.targetItemId}` : `d:${q.targetDecisionId}`;
      const open = openByTarget.get(key);
      return open ? { ...open, id: q.id } : null;
    })
    .filter((q): q is Question => q !== null);
  const optionQuestions = JSON.stringify(roundQuestions.map((q) => q.text));
  useEffect(() => {
    if (!resultsHelpers) return;
    const visible: string[] = JSON.parse(optionQuestions);
    const cacheKey = (q: string) => `${outputLang}:${resultsHelpers.questionKey(q)}`;
    const questions = visible.filter((q) => !Object.hasOwn(answerOptions, cacheKey(q)));
    if (questions.length === 0) return;
    let cancelled = false;
    requestQuestionOptions(originalText, questions)
      .then((res) => {
        if (cancelled) return;
        const map = Object.fromEntries(
          resultsHelpers
            .localQuestionOptions(questions, outputLang)
            .map((entry) => [cacheKey(entry.question), entry.options]),
        );
        for (const entry of res.questions) map[cacheKey(entry.question)] = entry.options;
        setAnswerOptions((prev) => ({ ...prev, ...map }));
      })
      .catch(() => {
        /* the local option bank is used below */
      });
    return () => {
      cancelled = true;
    };
  }, [originalText, optionQuestions, outputLang, answerOptions, resultsHelpers]);

  const chosenSummary: StyleChoiceSummary | null = useMemo(
    () =>
      chosen
        ? {
            name: chosen.style.name,
            platform: chosen.platform,
            palette: chosen.style.palette,
            ...(chosen.style.fonts ? { fonts: chosen.style.fonts } : {}),
          }
        : null,
    [chosen],
  );

  const currentBriefSnapshot = useMemo(
    () =>
      effectiveState
        ? JSON.stringify({
            items: effectiveState.items,
            outputLang,
            about,
            chosen: chosenSummary,
            refs: effectiveState.designReferences ?? [],
          })
        : null,
    [effectiveState, outputLang, about, chosenSummary],
  );

  const generateWrittenBrief = useCallback(
    async (force = false) => {
      if (!effectiveState || !view || !currentBriefSnapshot) return;
      if (!force && writtenBriefKey === currentBriefSnapshot && writtenBrief) return;
      const reqId = ++briefGenId.current;
      setWrittenBriefBusy(true);
      try {
        const [nextBrief, { formatWrittenBriefText }] = await Promise.all([
          requestWrittenBrief({
            state: effectiveState,
            view,
            about,
            chosen: chosenSummary,
          }),
          import('../shared/writtenBrief'),
        ]);
        if (briefGenId.current !== reqId) return;
        setWrittenBrief(nextBrief);
        setWrittenBriefText(formatWrittenBriefText(nextBrief.subject, nextBrief.body));
        setWrittenBriefEdited(false);
        setWrittenBriefKey(currentBriefSnapshot);
      } finally {
        if (briefGenId.current === reqId) {
          setWrittenBriefBusy(false);
        }
      }
    },
    [effectiveState, view, currentBriefSnapshot, writtenBriefKey, writtenBrief, about, chosenSummary],
  );

  useEffect(() => {
    if (activeTab !== 'brief' || !effectiveState || !view || !currentBriefSnapshot) return;
    if (writtenBriefBusy) return;
    if (writtenBrief && (writtenBriefEdited || writtenBriefKey === currentBriefSnapshot)) return;
    void generateWrittenBrief(false);
  }, [activeTab, effectiveState, view, currentBriefSnapshot, writtenBrief, writtenBriefBusy, writtenBriefEdited, writtenBriefKey, generateWrittenBrief]);

  function answerOptionsFor(question: Question): string[] {
    if (!resultsHelpers) return [];
    const key = `${outputLang}:${resultsHelpers.questionKey(question.text)}`;
    return answerOptions[key] ?? resultsHelpers.localQuestionOptions([question.text], outputLang)[0]?.options ?? [];
  }

  const clearShatter = useCallback(() => setShatter(0), []);

  function openTab(next: ResultTab) {
    if (next !== 'questions') setFocusQuestionId(null);
    if (next === activeTab) return;
    setTabDirection(tabOrder.indexOf(next) < tabOrder.indexOf(activeTab) ? 'back' : 'forward');
    setActiveTab(next);
  }

  function jumpToDecisionQuestion(decisionId: 'budget' | 'deadline') {
    if (state && view) {
      const targetIds = new Set(
        state.items.filter((i) => i.decisionId === decisionId).map((i) => i.id),
      );
      const q = roundQuestions.find(
        (item) => item.targetDecisionId === decisionId || (item.targetItemId && targetIds.has(item.targetItemId)),
      );
      setFocusQuestionId(q ? q.id : null);
    }
    openTab('questions');
  }

  function openAbout() {
    setError(null);
    if (!aboutTouched) {
      const inferred = inferContactFromRequest(draftText);
      setAbout((prev) => ({
        ...prev,
        email: inferred.email ?? prev.email,
        contactMethod: inferred.contactMethod ?? prev.contactMethod,
        phone: inferred.phone ?? prev.phone,
      }));
    }
    setIntake('about');
  }

  async function onAnalyse() {
    setBusy(true);
    setError(null);
    try {
      const [next, helpers] = await Promise.all([
        analyzeRequest(draftText),
        resultsHelpers ? Promise.resolve(resultsHelpers) : loadResultsHelpers(),
      ]);
      const detectedLang = next.outputLang ?? 'en';
      setOutputLang(detectedLang);
      setResultsHelpers(helpers);
      setQuestionRound(helpers.buildView(next, detectedLang).questions);
      const refs = designRefImages.map((img) => img.name);
      setState(refs.length > 0 ? { ...next, designReferences: refs } : next);
      setHistory([]);
      setActiveId(null);
      setActiveTab('questions');
      setTabDirection('forward');
      setManualEdits({});
      setStaleEditedIds(new Set());
      setConfirmingNew(false);
      briefGenId.current += 1;
      setWrittenBrief(null);
      setWrittenBriefText('');
      setWrittenBriefBusy(false);
      setMergeFeedback(null);
      setHourlyRate('');
      setHoursPerWeek('');
      setIncludeRealityInBrief(false);
      setWrittenBriefEdited(false);
      setWrittenBriefKey(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function applyClientAnswer(target: { itemId: string } | { decisionId: string }, answer: string) {
    if (!state || !view || !resultsHelpers) return;
    const nextState = resultsHelpers.applyAnswer(state, target, answer);
    if (nextState === state) return;

    const nextView = resultsHelpers.buildView(nextState);
    const changed = resultsHelpers.findChangedEditedSections(view.brief.sections, nextView.brief.sections, editedIds);
    if (changed.length > 0) {
      setStaleEditedIds((prev) => new Set([...prev, ...changed]));
    }

    setHistory((prev) => [...prev, state]);
    setState(nextState);
  }

  function handleUndo() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(previous);
    setStaleEditedIds(new Set());
    setMergeFeedback(null);
  }

  const askId = useMemo(
    () => (state && resultsHelpers ? resultsHelpers.computeBriefAskId(state.original, state.projectType) : ''),
    [state, resultsHelpers],
  );

  const handleMergeReplyLink = useCallback(
    async (rawInput: string, allowExpired = false) => {
      if (!state || !view || !resultsHelpers || mergeBusyRef.current) return;
      mergeBusyRef.current = true;
      setMergeBusy(true);
      try {
        const expectedAskId = resultsHelpers.computeBriefAskId(state.original, state.projectType);
        const decoded = await resultsHelpers.decodeClarifyLink(rawInput, {
          expectedAskId,
          allowExpired,
        });
        if (!decoded.ok) {
          setMergeFeedback({
            kind: decoded.code === 'expired' ? 'expired' : 'error',
            message: decoded.message,
            ...(decoded.code === 'expired' ? { rawInput } : {}),
          });
          return;
        }
        if (decoded.payload.kind !== 'reply') {
          setMergeFeedback({
            kind: 'error',
            message: 'That is a client questions link, not a reply link. Send it to your client and paste the reply link they return.',
          });
          return;
        }

        const merged = resultsHelpers.mergeClarifyReply(state, decoded.payload);
        if (merged.mergedCount === 0) {
          setMergeFeedback({
            kind: 'info',
            message:
              merged.skippedNonAnswers > 0
                ? '0 answers merged — only "not sure" replies remained, keeping those decisions open.'
                : '0 new answers merged (already up to date).',
          });
          return;
        }

        const nextView = resultsHelpers.buildView(merged.nextState, outputLang);
        const changed = resultsHelpers.findChangedEditedSections(view.brief.sections, nextView.brief.sections, editedIds);
        if (changed.length > 0) {
          setStaleEditedIds((prev) => new Set([...prev, ...changed]));
        }

        const changedClaims = merged.nextState.items
          .filter((it) => merged.changedItemIds.includes(it.id))
          .map((it) => it.claim);

        setHistory((prev) => [...prev, state]);
        setState(merged.nextState);
        if (merged.changedItemIds[0]) setActiveId(merged.changedItemIds[0]);
        setMergeFeedback({
          kind: 'success',
          message: `${merged.mergedCount} answer${merged.mergedCount === 1 ? '' : 's'} merged into Confirmed.`,
          changedClaims,
        });
      } finally {
        mergeBusyRef.current = false;
        setMergeBusy(false);
      }
    },
    [state, view, resultsHelpers, outputLang, editedIds],
  );

  // Auto-detect and merge a reply #c= link opened while a brief review session is already open.
  useEffect(() => {
    if (!clarifyHash || !state || !resultsHelpers) return;
    let cancelled = false;
    void resultsHelpers.decodeClarifyLink(clarifyHash, { allowExpired: true }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.payload.kind === 'reply') {
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        }
        setClarifyHash(null);
        setActiveTab('questions');
        void handleMergeReplyLink(clarifyHash);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [clarifyHash, state, resultsHelpers, handleMergeReplyLink]);

  function onEditSection(id: string, text: string) {
    setManualEdits((prev) => ({ ...prev, [id]: text.split('\n') }));
    setStaleEditedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function onResetSection(id: string) {
    setManualEdits((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, id)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setStaleEditedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function onKeepManualEdit(id: string) {
    setStaleEditedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function confirmResetToNewRequest() {
    setAnswerOptions({});
    setQuestionRound([]);
    setDraftText('');
    setImages([]);
    setState(null);
    setHistory([]);
    setActiveId(null);
    setManualEdits({});
    setStaleEditedIds(new Set());
    setConfirmingNew(false);
    setChosen(null);
    setStyleNotes('');
    setAbout(createInitialAboutInfo(''));
    setAboutTouched(false);
    setOutputLang('en');
    setHourlyRate('');
    setHoursPerWeek('');
    setIncludeRealityInBrief(false);
    setMergeFeedback(null);
    setClarifyHash(null);
    briefGenId.current += 1;
    setWrittenBrief(null);
    setWrittenBriefText('');
    setWrittenBriefBusy(false);
    setWrittenBriefEdited(false);
    setWrittenBriefKey(null);
    revealIntake();
  }

  function useStyle(style: StylePick, platform: StylePlatform) {
    setChosen({ style, platform });
    setBrowsingStyles(false);
  }

  const realityAppendix = useMemo(() => {
    if (!effectiveState || !view || !resultsHelpers) return '';
    const r = Number(hourlyRate);
    const h = Number(hoursPerWeek);
    const report = resultsHelpers.evaluateRealityCheck({
      state: effectiveState,
      view,
      hourlyRate: Number.isFinite(r) && r > 0 ? r : null,
      hoursPerWeek: Number.isFinite(h) && h > 0 ? h : null,
    });
    return resultsHelpers.formatRealityCheckForBrief(report);
  }, [effectiveState, view, resultsHelpers, hourlyRate, hoursPerWeek]);

  const reviewCount = view ? view.confirmed.length + view.unclear.length + view.missing.length : 0;

  const scene = clarifyHash && !state ? 'clarify' : state && view ? 'results' : intake;
  useEffect(() => { window.scrollTo(0, 0); }, [scene, activeTab]);

  const tabs: { id: ResultTab; label: string; count: number }[] = view
    ? [
        { id: 'questions', label: 'Questions', count: roundQuestions.length },
        { id: 'review', label: 'Review', count: reviewCount },
        { id: 'brief', label: 'Brief', count: sections.length },
      ]
    : [];

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="app-canvas" aria-hidden="true">
        <div className="bg-photo bg-photo-a" />
        <div className="bg-photo bg-photo-b" />
        <div className="bg-photo bg-photo-c" />
      </div>
      <LiquidPour />
      <PondRipples live={live} />
      {shatter > 0 && <ShatterOverlay key={shatter} live={live} onDone={clearShatter} />}

      {scene !== 'intro' && <header className="liquid-glass sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-md" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight text-slate-900">BriefReady</span>
            <span className="hidden truncate border-l border-slate-200 pl-3 text-xs font-medium text-slate-500 lg:block">
              Clear requirements, before the first line of code.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {state && (
              <>
                {confirmingNew ? (
                  <div role="alertdialog" aria-label="Confirm new request" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs">
                    <span className="font-medium text-amber-900">Clear current brief and start over?</span>
                    <button
                      type="button"
                      onClick={confirmResetToNewRequest}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Yes, start over
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingNew(false)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingNew(true)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    New request
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>}

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Suspense fallback={<StageFallback />}>
        <div key={`scene-${scene}`} className="fx-scene">
        {scene === 'clarify' && clarifyHash ? (
          <ClarifyClientPage
            hash={clarifyHash}
            onExitToApp={() => {
              if (typeof window !== 'undefined' && window.location.hash) {
                window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
              }
              setClarifyHash(null);
              setIntake('request');
            }}
          />
        ) : scene === 'intro' ? (
          <section className="brand-intro relative" aria-label="BriefReady">
            <img src="/favicon.svg" alt="" /><h1 aria-label="BriefReady"><span>Brief</span><span>Ready</span></h1>
            <button type="button" aria-label="Next" className="absolute inset-0 cursor-pointer" onClick={() => revealIntake()} />
          </section>
        ) : scene === 'request' ? (
          <RequestInput text={draftText} onTextChange={setDraftText} live={live} onContinue={() => setIntake('styles')} />
        ) : !state || !view ? (
          intake === 'styles' ? (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <fieldset hidden={Boolean(chosen) && !browsingStyles} disabled={busy || imageWorking}>
                <StyleCatalog text={draftText} onUseStyle={useStyle} />
              </fieldset>
              {chosen && <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="font-medium text-indigo-800">Selected: {chosen.style.name} · {chosen.platform === 'apk' ? 'Android app' : 'Website'}</p>
                {!browsingStyles && <button type="button" className="flow-secondary" disabled={busy || imageWorking}
                  onClick={() => setBrowsingStyles(true)}>Change style</button>}
              </div>}
              {error && <p role="alert" className="text-red-700">{error}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" disabled={busy || imageWorking} onClick={() => revealIntake()}>← Back to request</button>
                <button ref={styleNext} type="button" className="flow-primary" disabled={busy || imageWorking} onClick={openAbout}>
                  {chosen || images.length ? 'Next' : 'Skip'}
                </button>
              </div>
              <StyleAttachments
                images={images}
                onImagesChange={setImages}
                text={draftText}
                onTextChange={setDraftText}
                styleNotes={styleNotes}
                onStyleNotesChange={setStyleNotes}
                busy={busy || imageWorking}
                onWorking={setImageWorking}
              />
            </section>
          ) : (
            <AboutYou
              value={about}
              busy={busy}
              error={error}
              onChange={(next) => {
                setAboutTouched(true);
                setAbout(next);
              }}
              onBack={() => { setError(null); setIntake('styles'); }}
              onContinue={onAnalyse}
              onSkip={onAnalyse}
            />
          )
        ) : (
          <div className="space-y-4">
            {/* Status & warnings */}
            {state.mode === 'ai' ? (
              <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
                <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>AI-assisted review (every quote verified against the client&apos;s words).</span>
              </p>
            ) : (
              state.notice && (
                <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{state.notice}</span>
                </p>
              )
            )}

            {state.warnings.map((w) => (
              <p key={w} role="status" className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-100 p-3 text-sm text-slate-800">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                <span>{w}</span>
              </p>
            ))}



            {/* Desktop layout: tabs become a side rail; panels flip like a book page. */}
            <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
              <div
                role="tablist"
                aria-label="Brief sections"
                aria-orientation="vertical"
                className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:h-fit lg:flex-col lg:overflow-visible lg:pb-0"
                onKeyDown={(e) => {
                  const idx = tabOrder.indexOf(activeTab);
                  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    openTab(tabOrder[(idx + 1) % tabOrder.length]);
                  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    openTab(tabOrder[(idx + tabOrder.length - 1) % tabOrder.length]);
                  }
                }}
              >
                {tabs.map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`tab-${tab.id}`}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      aria-controls={`panel-${tab.id}`}
                      onClick={() => openTab(tab.id)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:w-full lg:justify-between ${
                        selected
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-white/85 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs ${
                          selected ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
                <label className="mt-2 block space-y-1 text-xs font-medium text-slate-700">
                  <span>Output language</span>
                  <select
                    aria-label="Output language"
                    value={outputLang}
                    onChange={(e) => setOutputLang(e.target.value as OutputLang)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </label>
                <p className="hidden pt-2 text-xs leading-5 text-slate-500 canvas-text-dim lg:block">
                  AI can miss items or misread context. Review the brief before relying on it.
                </p>
              </div>

              <div key={activeTab} data-direction={tabDirection} className="fx-panel min-w-0">
                {activeTab === 'questions' && (
                  <div id="panel-questions" role="tabpanel" aria-labelledby="tab-questions">
                    <QuestionsPanel
                      questionRound={questionRound}
                      questions={roundQuestions}
                      canUndo={history.length > 0}
                      onUndo={handleUndo}
                      onAnswerItem={(id, t) => applyClientAnswer({ itemId: id }, t)}
                      onAnswerDecision={(id, t) => applyClientAnswer({ decisionId: id }, t)}
                      optionsFor={answerOptionsFor}
                      focusQuestionId={focusQuestionId}
                      askId={askId}
                      projectType={state.projectType}
                      outputLang={outputLang}
                      originalText={state.original}
                      mergeBusy={mergeBusy}
                      mergeFeedback={mergeFeedback}
                      onMergeReplyLink={handleMergeReplyLink}
                      onFinish={() => openTab('review')}
                    />
                  </div>
                )}

                {activeTab === 'review' && (
                  <div id="panel-review" role="tabpanel" aria-labelledby="tab-review" className="space-y-4">
                      <ReviewPanel
                        view={view}
                        activeId={activeId}
                        canUndo={history.length > 0}
                        onUndo={handleUndo}
                        onSelect={setActiveId}
                        onAnswerItem={(id, t) => applyClientAnswer({ itemId: id }, t)}
                        onAnswerDecision={(id, t) => applyClientAnswer({ decisionId: id }, t)}
                        onFinish={() => openTab('brief')}
                      />
                    <RealityCheckPanel
                      state={effectiveState!}
                      view={view}
                      hourlyRate={hourlyRate}
                      hoursPerWeek={hoursPerWeek}
                      onChangeHourlyRate={setHourlyRate}
                      onChangeHoursPerWeek={setHoursPerWeek}
                      onJumpToDecision={jumpToDecisionQuestion}
                    />
                    <OriginalPanel original={draftText.trim() || state.original} items={state.items} activeId={activeId} />
                  </div>
                )}


                {activeTab === 'brief' && (
                  <div id="panel-brief" role="tabpanel" aria-labelledby="tab-brief">
                    <BriefEditor
                      writtenBrief={writtenBrief}
                      writtenBriefText={writtenBriefText}
                      writtenBriefBusy={writtenBriefBusy}
                      writtenBriefEdited={writtenBriefEdited}
                      unresolvedQuestionCount={view.unclear.length + view.missing.length}
                      onChangeWrittenBrief={(nextText) => {
                        setWrittenBriefText(nextText);
                        setWrittenBriefEdited(true);
                      }}
                      onRegenerate={() => void generateWrittenBrief(true)}
                      onReviewQuestions={() => openTab('questions')}
                      sections={sections}
                      editedIds={editedIds}
                      staleEditedIds={staleEditedIds}
                      designReferenceImages={designRefImages}
                      chosen={chosen}
                      onEditSection={onEditSection}
                      onResetSection={onResetSection}
                      onKeepManualEdit={onKeepManualEdit}
                      realityCheckAppendix={realityAppendix}
                      includeRealityCheck={includeRealityInBrief}
                      onToggleIncludeRealityCheck={setIncludeRealityInBrief}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </div>
        </Suspense>
      </main>

      {scene !== 'intro' && <footer className="relative z-10 border-t border-slate-200/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs sm:px-6 lg:px-8">
          <span className="font-medium text-slate-500 canvas-text-dim">BriefReady · Team Dry Run</span>
          <span className="text-slate-500 canvas-text-dim">Nothing is stored on the server.</span>
        </div>
      </footer>}
    </div>
  );
}
