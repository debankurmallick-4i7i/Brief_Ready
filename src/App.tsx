import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialAboutInfo, inferContactFromRequest, type AboutInfo } from '../shared/about';
import type { StyleChoiceSummary, WrittenBrief } from '../shared/writtenBrief';
import type { AnalysisState, OutputLang, Question } from '../shared/types';
import { analyzeOffline, analyzeRequest, requestQuestionOptions, requestWrittenBrief } from './lib/api';
import type { ResultsHelpers } from './lib/resultsHelpers';
import type { ImageAttachment } from './lib/images';
import type { MergeFeedback } from './components/QuestionsPanel';
import { RequestInput } from './components/RequestInput';
import { AlertIcon, CheckCircleIcon, MoonIcon, QuestionCircleIcon, SunIcon } from './components/Icons';
import {
  applyThemeToDocument,
  getAnimationEnabled,
  resolveTheme,
  saveAnimationEnabled,
  toggleTheme,
  type ThemeMode,
} from './lib/theme';
import { clearSession, loadSession, saveSession, SESSION_VERSION, shouldPersistSession, type SavedSession } from './lib/session';
import { tileTiltHandlers } from './lib/tileTilt';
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
const loadTrustReportPanel = () => import('./components/TrustReportPanel').then((m) => ({ default: m.TrustReportPanel }));
const loadClarifyClientPage = () => import('./components/ClarifyClientPage').then((m) => ({ default: m.ClarifyClientPage }));
const loadBackground3D = () => import('./components/Background3D').then((m) => ({ default: m.Background3D }));
const loadHowToUse = () => import('./components/HowToUse').then((m) => ({ default: m.HowToUse }));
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
const TrustReportPanel = lazy(loadTrustReportPanel);
const ClarifyClientPage = lazy(loadClarifyClientPage);
const Background3D = lazy(loadBackground3D);
const HowToUse = lazy(loadHowToUse);

function StageFallback() {
  return (
    <div
      role="status"
      aria-label="Loading section"
      className="ui-card mx-auto w-full max-w-2xl space-y-3 rounded-lg p-6"
    >
      <div className="h-5 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800/70" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800/70" />
    </div>
  );
}

function formatStatusNotice(notice: string | null | undefined): string | null {
  if (!notice) return null;
  if (/OPENAI_API_KEY|GEMINI_API_KEY|no API key|AI analysis is off/i.test(notice)) {
    return 'AI is off. Using rule-based review.';
  }
  return notice;
}

type ResultTab = 'questions' | 'review' | 'brief';
const tabOrder: ResultTab[] = ['questions', 'review', 'brief'];

export default function App() {
  const [initialSession] = useState<SavedSession | null>(() => loadSession());
  const [theme, setTheme] = useState<ThemeMode>(() => resolveTheme());
  const [bgAnimEnabled, setBgAnimEnabled] = useState<boolean>(() => getAnimationEnabled());
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const [draftText, setDraftText] = useState<string>(() => initialSession?.draftText ?? '');
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [state, setState] = useState<AnalysisState | null>(() => initialSession?.state ?? null);
  const [history, setHistory] = useState<AnalysisState[]>(() => initialSession?.history ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => initialSession?.activeId ?? null);
  const [activeTab, setActiveTab] = useState<ResultTab>(() => initialSession?.activeTab ?? 'questions');
  const [questionStep, setQuestionStep] = useState<number>(() => initialSession?.questionStep ?? 0);
  const [tabDirection, setTabDirection] = useState<'forward' | 'back'>('forward');
  const [manualEdits, setManualEdits] = useState<Record<string, string[]>>(() => initialSession?.manualEdits ?? {});
  const [staleEditedIds, setStaleEditedIds] = useState<Set<string>>(() => new Set(initialSession?.staleEditedIds ?? []));
  const [confirmingNew, setConfirmingNew] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [chosen, setChosen] = useState<{ style: StylePick; platform: StylePlatform } | null>(() => initialSession?.chosen ?? null);
  const [styleNotes, setStyleNotes] = useState(() => initialSession?.styleNotes ?? '');
  const [browsingStyles, setBrowsingStyles] = useState(() => initialSession?.browsingStyles ?? true);
  const styleNext = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (chosen && !browsingStyles) {
      styleNext.current?.focus({ preventScroll: true });
      styleNext.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [chosen, browsingStyles]);
  const [intake, setIntake] = useState<'intro' | 'request' | 'styles' | 'about'>(() => initialSession?.intake ?? 'intro');
  const [about, setAbout] = useState<AboutInfo>(() => initialSession?.about ?? createInitialAboutInfo(''));
  const [aboutTouched, setAboutTouched] = useState(() => initialSession?.aboutTouched ?? false);
  const [imageWorking, setImageWorking] = useState(false);
  const revealIntake = useCallback(() => {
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
      void loadHowToUse();
    }, 350);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(preloadTimer);
    };
  }, [intake, revealIntake]);
  const [answerOptions, setAnswerOptions] = useState<Record<string, string[]>>(() => initialSession?.answerOptions ?? {});
  const [questionRound, setQuestionRound] = useState<Question[]>(() => initialSession?.questionRound ?? []);
  const [writtenBrief, setWrittenBrief] = useState<WrittenBrief | null>(() => initialSession?.writtenBrief ?? null);
  const [writtenBriefText, setWrittenBriefText] = useState(() => initialSession?.writtenBriefText ?? '');
  const [writtenBriefBusy, setWrittenBriefBusy] = useState(false);
  const [writtenBriefEdited, setWrittenBriefEdited] = useState(() => initialSession?.writtenBriefEdited ?? false);
  const [writtenBriefKey, setWrittenBriefKey] = useState<string | null>(() => initialSession?.writtenBriefKey ?? null);
  const briefGenId = useRef(0);
  const [resultsHelpers, setResultsHelpers] = useState<ResultsHelpers | null>(null);
  const [outputLang, setOutputLang] = useState<OutputLang>(() => initialSession?.outputLang ?? 'en');
  const [hourlyRate, setHourlyRate] = useState(() => initialSession?.hourlyRate ?? '');
  const [hoursPerWeek, setHoursPerWeek] = useState(() => initialSession?.hoursPerWeek ?? '');
  const [includeRealityInBrief, setIncludeRealityInBrief] = useState(() => initialSession?.includeRealityInBrief ?? false);
  const [focusQuestionId, setFocusQuestionId] = useState<string | null>(null);
  const [clarifyHash, setClarifyHash] = useState<string | null>(() =>
    typeof window !== 'undefined' && /(?:^|[#?&])c=/.test(window.location.hash) ? window.location.hash : null,
  );
  const [clarifyKind, setClarifyKind] = useState<'checking' | 'ask' | 'reply' | 'other'>(() =>
    typeof window !== 'undefined' && /(?:^|[#?&])c=/.test(window.location.hash) ? 'checking' : 'other',
  );
  const [mergeBusy, setMergeBusy] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);
  const analyseBusyRef = useRef(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const mergeBusyRef = useRef(false);
  const [mergeFeedback, setMergeFeedback] = useState<MergeFeedback | null>(null);

  useEffect(() => {
    if (!state || resultsHelpers) return;
    let cancelled = false;
    void loadResultsHelpers().then((helpers) => {
      if (!cancelled) setResultsHelpers(helpers);
    });
    return () => {
      cancelled = true;
    };
  }, [state, resultsHelpers]);

  useEffect(() => {
    const syncHash = () => {
      if (typeof window === 'undefined') return;
      if (/(?:^|[#?&])c=/.test(window.location.hash)) {
        setClarifyHash(window.location.hash);
        setClarifyKind('checking');
      } else {
        setClarifyHash(null);
        setClarifyKind('other');
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    // Never overwrite or erase the developer's saved brief while viewing a #c= clarify link.
    if (!shouldPersistSession(clarifyHash)) return;
    if (!state && !draftText && !chosen && !styleNotes.trim() && !aboutTouched) {
      if (intake === 'intro') return;
      clearSession();
      return;
    }
    saveSession({
      v: SESSION_VERSION,
      intake: intake === 'intro' ? 'request' : intake,
      draftText,
      state,
      history,
      activeTab,
      activeId,
      questionStep,
      questionRound,
      manualEdits,
      staleEditedIds: [...staleEditedIds],
      answerOptions,
      chosen,
      styleNotes,
      browsingStyles,
      about,
      aboutTouched,
      outputLang,
      hourlyRate,
      hoursPerWeek,
      includeRealityInBrief,
      writtenBrief,
      writtenBriefText,
      writtenBriefEdited,
      writtenBriefKey,
    });
  }, [
    clarifyHash,
    intake,
    draftText,
    state,
    history,
    activeTab,
    activeId,
    questionStep,
    questionRound,
    manualEdits,
    staleEditedIds,
    answerOptions,
    chosen,
    styleNotes,
    browsingStyles,
    about,
    aboutTouched,
    outputLang,
    hourlyRate,
    hoursPerWeek,
    includeRealityInBrief,
    writtenBrief,
    writtenBriefText,
    writtenBriefEdited,
    writtenBriefKey,
  ]);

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
    setOptionsLoading(true);
    requestQuestionOptions(originalText, questions)
      .then((res) => {
        if (cancelled) return;
        const map = Object.fromEntries(
          resultsHelpers
            .localQuestionOptions(questions, outputLang, originalText)
            .map((entry) => [cacheKey(entry.question), entry.options]),
        );
        for (const entry of res.questions) map[cacheKey(entry.question)] = entry.options;
        setAnswerOptions((prev) => ({ ...prev, ...map }));
      })
      .catch(() => {
        /* the local option bank is used below */
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => {
      cancelled = true;
      setOptionsLoading(false);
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
    return answerOptions[key] ?? resultsHelpers.localQuestionOptions([question.text], outputLang, originalText)[0]?.options ?? [];
  }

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

  async function applyAnalyzedState(next: AnalysisState, helpers: ResultsHelpers) {
    const detectedLang = next.outputLang ?? 'en';
    setOutputLang(detectedLang);
    setResultsHelpers(helpers);
    setQuestionRound(helpers.buildView(next, detectedLang).questions);
    const refs = designRefImages.map((img) => img.name);
    setState(refs.length > 0 ? { ...next, designReferences: refs } : next);
    setHistory([]);
    setActiveId(null);
    setActiveTab('questions');
    setQuestionStep(0);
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
  }

  async function runAnalysis(forceRulesOnly = false) {
    if (analyseBusyRef.current) return;
    if (!draftText.trim()) {
      setError('Please enter a client request first before analysing.');
      revealIntake();
      return;
    }
    analyseBusyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const [next, helpers] = await Promise.all([
        forceRulesOnly
          ? analyzeOffline(draftText, 'Using rule-based review in your browser (no AI needed).')
          : analyzeRequest(draftText),
        resultsHelpers ? Promise.resolve(resultsHelpers) : loadResultsHelpers(),
      ]);
      await applyAnalyzedState(next, helpers);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      analyseBusyRef.current = false;
      setBusy(false);
    }
  }

  function onAnalyse() {
    return runAnalysis(false);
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

  // Inspect #c= links: auto-merge a reply into an open brief, or isolate client ask views without touching saved briefs.
  useEffect(() => {
    if (!clarifyHash) {
      setClarifyKind('other');
      return;
    }
    let cancelled = false;
    void import('../shared/clarifyLink').then(({ decodeClarifyLink }) =>
      decodeClarifyLink(clarifyHash, { allowExpired: true }),
    ).then((res) => {
      if (cancelled) return;
      if (res.ok && res.payload.kind === 'reply' && state) {
        if (!resultsHelpers) return;
        setClarifyKind('reply');
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        }
        setClarifyHash(null);
        setActiveTab('questions');
        void handleMergeReplyLink(clarifyHash);
      } else if (res.ok && res.payload.kind === 'ask') {
        setClarifyKind('ask');
      } else {
        setClarifyKind('other');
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
    clearSession();
    setAnswerOptions({});
    setQuestionRound([]);
    setQuestionStep(0);
    setDraftText('');
    setImages([]);
    setState(null);
    setHistory([]);
    setActiveId(null);
    setActiveTab('questions');
    setManualEdits({});
    setStaleEditedIds(new Set());
    setConfirmingNew(false);
    setChosen(null);
    setStyleNotes('');
    setBrowsingStyles(true);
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

  const waitingReplyCheck = Boolean(clarifyHash && state && clarifyKind === 'checking');
  const showingClarify = Boolean(clarifyHash) && !waitingReplyCheck && !(state && clarifyKind === 'reply');
  const scene = showingClarify ? 'clarify' : state && view ? 'results' : state || waitingReplyCheck ? 'loading' : intake;
  useEffect(() => { window.scrollTo(0, 0); }, [scene, activeTab]);

  const tabs: { id: ResultTab; label: string; count: number }[] = view
    ? [
        { id: 'questions', label: 'Questions', count: roundQuestions.length },
        { id: 'review', label: 'Review', count: reviewCount },
        { id: 'brief', label: 'Brief', count: sections.length },
      ]
    : [];

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#F4F4F5] text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-white"
      >
        Skip to main content
      </a>
      {theme === 'dark' && (
        <Suspense fallback={null}>
          <Background3D enabled={bgAnimEnabled} />
        </Suspense>
      )}
      {scene !== 'intro' && <header className="sticky top-0 z-30 border-b border-[#D4D4D8] bg-white dark:border-[#3A3A44] dark:bg-[#151518] print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1 sm:gap-4 sm:px-6 sm:py-1.5 lg:px-8">
          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5">
            <img src="/favicon.svg" alt="" className="h-5 w-5 rounded-md sm:h-6 sm:w-6" aria-hidden="true" />
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-base">BriefReady</span>
            <span className="hidden truncate border-l border-zinc-200 pl-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400 lg:block">
              Clear requirements before the first line of code
            </span>
          </div>

          <div className={confirmingNew ? 'flex flex-wrap items-center justify-end gap-1.5 sm:gap-2' : 'flex shrink-0 items-center justify-end gap-1.5 sm:gap-2'}>
            {state && (
              <>
                {confirmingNew ? (
                  <div role="alertdialog" aria-label="Confirm new request" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs dark:border-amber-800/70 dark:bg-amber-950/60 sm:px-3 sm:py-1.5">
                    <span className="font-medium text-amber-900 dark:text-amber-200">Clear current brief and start over?</span>
                    <button
                      type="button"
                      onClick={confirmResetToNewRequest}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500 dark:focus-visible:outline-indigo-400"
                    >
                      Yes, start over
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingNew(false)}
                      className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingNew(true)}
                    className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400 sm:min-h-[44px] sm:px-3 sm:py-1.5"
                  >
                    <span className="sm:hidden">New</span>
                    <span className="hidden sm:inline">New request</span>
                  </button>
                )}
              </>
            )}
            {theme === 'dark' && (
              <button
                type="button"
                aria-pressed={bgAnimEnabled}
                onClick={() =>
                  setBgAnimEnabled((prev) => {
                    const next = !prev;
                    saveAnimationEnabled(next);
                    return next;
                  })
                }
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-[#3A3A44] bg-[#1C1C21] px-2 text-xs font-medium text-zinc-200 hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:min-h-[44px] sm:px-2.5"
              >
                <span className="sm:hidden">{bgAnimEnabled ? '3D on' : '3D off'}</span>
                <span className="hidden sm:inline">{bgAnimEnabled ? 'Animation on' : 'Animation off'}</span>
              </button>
            )}
            <a
              href="/blog/"
              title="Read the BriefReady blog"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400 sm:px-2.5"
            >
              Blog
            </a>
            <button
              type="button"
              data-how-to-use="true"
              onClick={() => setGuideOpen(true)}
              aria-label="How to use BriefReady"
              aria-haspopup="dialog"
              title="How to use BriefReady"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400 sm:px-2.5"
            >
              <QuestionCircleIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">How to use</span>
            </button>
            <button
              type="button"
              data-theme-toggle="true"
              onClick={() => setTheme((prev) => toggleTheme(prev))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-indigo-400 sm:px-2.5"
            >
              {theme === 'dark' ? (
                <>
                  <SunIcon className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <MoonIcon className="h-4 w-4 text-zinc-700" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>}

      <main id="main-content" className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {isOffline && scene !== 'intro' && (
          <div role="status" className="mb-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
            <AlertIcon className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>You are offline — AI calls are paused, and rule-based review, local options, and clarification links still work in this tab.</span>
          </div>
        )}
        {scene !== 'intro' && scene !== 'clarify' && (() => {
          const steps = [
            { id: 'request', label: 'Request' },
            { id: 'styles', label: 'Style' },
            { id: 'about', label: 'About you' },
            { id: 'questions', label: 'Questions' },
            { id: 'review', label: 'Review' },
            { id: 'brief', label: 'Brief' },
          ] as const;
          const activeStepIdx =
            scene === 'request'
              ? 0
              : !state && intake === 'styles'
                ? 1
                : !state && intake === 'about'
                  ? 2
                  : state && activeTab === 'review'
                    ? 4
                    : state && activeTab === 'brief'
                      ? 5
                      : state
                        ? 3
                        : 0;
          const handleStepClick = (idx: number) => {
            if (state && idx >= 3) {
              openTab(idx === 3 ? 'questions' : idx === 4 ? 'review' : 'brief');
            } else if (!state && idx <= 2 && (idx === 0 || draftText.trim().length > 0)) {
              if (idx === 0) revealIntake();
              else if (idx === 1) setIntake('styles');
              else openAbout();
            }
          };
          return (
            <nav
              aria-label="Brief steps"
              className={state ? 'mb-4 hidden w-full lg:block print:hidden' : 'mb-3 w-full sm:mb-4 print:hidden'}
            >
              {/* Mobile intake: compact single-row step strip (results tabs replace this nav below lg). */}
              {!state && (
                <ol className="grid grid-cols-3 gap-1 sm:hidden">
                  {steps.slice(0, 3).map((stepItem, idx) => {
                    const isCurrent = idx === activeStepIdx;
                    const isDone = idx < activeStepIdx;
                    const clickable = idx === 0 || draftText.trim().length > 0;
                    return (
                      <li key={stepItem.id} className="min-w-0">
                        <button
                          type="button"
                          disabled={!clickable}
                          onClick={() => handleStepClick(idx)}
                          aria-current={isCurrent ? 'step' : undefined}
                          className={`flex w-full items-center justify-center gap-1 truncate rounded-md border px-1.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                            isCurrent
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : isDone
                                ? 'border-[#D4D4D8] bg-white text-zinc-800 hover:border-indigo-500 dark:border-[#3A3A44] dark:bg-[#151518] dark:text-zinc-200 dark:hover:border-indigo-400'
                                : 'border-[#D4D4D8] bg-zinc-50 text-zinc-600 disabled:cursor-default dark:border-[#3A3A44] dark:bg-[#1C1C21]/90 dark:text-zinc-400'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircleIcon className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <span className="shrink-0 font-semibold">{idx + 1}.</span>
                          )}
                          <span className="truncate">{stepItem.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
              <ol className="hidden sm:grid sm:grid-cols-6 sm:gap-2">
                {steps.map((stepItem, idx) => {
                  const isCurrent = idx === activeStepIdx;
                  const isDone = idx < activeStepIdx;
                  const clickable = (state && idx >= 3) || (!state && idx <= 2 && (idx === 0 || draftText.trim().length > 0));
                  return (
                    <li key={stepItem.id} className="min-w-0">
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => handleStepClick(idx)}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`flex w-full items-center justify-center gap-1.5 truncate rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                          isCurrent
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : isDone
                              ? 'border-[#D4D4D8] bg-white text-zinc-800 hover:border-indigo-500 dark:border-[#3A3A44] dark:bg-[#151518] dark:text-zinc-200 dark:hover:border-indigo-400'
                              : 'border-[#D4D4D8] bg-zinc-50 text-zinc-600 disabled:cursor-default dark:border-[#3A3A44] dark:bg-[#1C1C21]/90 dark:text-zinc-400'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <span className="shrink-0 font-semibold">{idx + 1}.</span>
                        )}
                        <span className="truncate">{stepItem.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          );
        })()}
        <Suspense fallback={<StageFallback />}>
        <div
          key={`scene-${scene}`}
          className={
            scene === 'about' || scene === 'clarify' || scene === 'loading'
              ? 'card-enter flex min-h-[calc(100svh-12rem)] w-full flex-col items-center justify-center'
              : scene === 'request'
                ? 'card-enter flex w-full flex-col items-center'
                : 'card-enter'
          }
        >
        {scene === 'clarify' && clarifyHash ? (
          <ClarifyClientPage
            hash={clarifyHash}
            onExitToApp={() => {
              if (typeof window !== 'undefined' && window.location.hash) {
                window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
              }
              setClarifyHash(null);
              if (!state) setIntake('request');
            }}
          />
        ) : scene === 'loading' ? (
          <StageFallback />
        ) : scene === 'intro' ? (
          <section className="brand-intro relative" aria-label="BriefReady">
            <img src="/favicon.svg" alt="" /><h1 aria-label="BriefReady"><span>Brief</span><span>Ready</span></h1>
            <button type="button" aria-label="Next" className="absolute inset-0 cursor-pointer" onClick={() => revealIntake()} />
          </section>
        ) : scene === 'request' ? (
          <RequestInput text={draftText} onTextChange={setDraftText} onContinue={() => setIntake('styles')} />
        ) : !state || !view ? (
          intake === 'styles' ? (
            <section className="ui-card mx-auto w-full max-w-6xl space-y-4 rounded-lg p-4 sm:p-6">
              <fieldset hidden={Boolean(chosen) && !browsingStyles} disabled={busy || imageWorking}>
                <StyleCatalog text={draftText} onUseStyle={useStyle} />
              </fieldset>
              {chosen && <div className="ui-tile flex flex-wrap items-center justify-between gap-3 rounded-lg p-3">
                <p role="status" className="text-sm font-medium text-indigo-700 dark:text-indigo-400">Selected: {chosen.style.name} · {chosen.platform === 'apk' ? 'Android app' : 'Website'}</p>
                {!browsingStyles && <button type="button" className="flow-secondary" disabled={busy || imageWorking}
                  onClick={() => setBrowsingStyles(true)}>Change style</button>}
              </div>}
              {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4D4D8] pt-4 dark:border-[#3A3A44]">
                <button
                  type="button"
                  disabled={busy || imageWorking}
                  onClick={() => revealIntake()}
                  className="text-sm font-medium text-zinc-600 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:outline-indigo-400"
                >
                  ← Back to request
                </button>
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
              onFallbackAnalyse={() => void runAnalysis(true)}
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
              <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>AI-assisted review (every quote verified against the client&apos;s words).</span>
              </p>
            ) : (
              formatStatusNotice(state.notice) && (
                <p role="status" className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  <AlertIcon className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                  <span>{formatStatusNotice(state.notice)}</span>
                </p>
              )
            )}

            {state.warnings.map((w) => (
              <p key={w} role="status" className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                <span>{w}</span>
              </p>
            ))}

            {/* Desktop layout: quiet left navigation rail + single/two-column content */}
            <div className="grid gap-4 lg:grid-cols-[216px_minmax(0,1fr)] lg:gap-6">
              <div className="flex flex-col gap-2 lg:sticky lg:top-16 lg:h-fit print:hidden">
                <div
                  role="tablist"
                  aria-label="Brief sections"
                  aria-orientation="vertical"
                  className="flex flex-wrap items-center gap-1.5 sm:gap-2 lg:flex-col lg:items-stretch"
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
                        {...tileTiltHandlers}
                        className={`interactive-tile inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 sm:gap-2 sm:px-3 sm:py-2 sm:text-sm lg:w-full lg:justify-between ${
                          selected
                            ? 'border border-indigo-600 bg-indigo-600 text-white'
                            : 'border border-[#D4D4D8] bg-white text-zinc-700 hover:border-indigo-500 hover:bg-zinc-50 hover:text-zinc-900 dark:border-[#3A3A44] dark:bg-[#151518] dark:text-zinc-300 dark:hover:border-indigo-400 dark:hover:bg-[#1C1C21] dark:hover:text-zinc-100'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-xs ${
                            selected ? 'bg-indigo-700 text-white' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <label className="w-full space-y-1 pt-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 sm:ml-auto sm:w-auto sm:pt-0 lg:ml-0 lg:w-full lg:pt-2">
                  <span className="sr-only lg:not-sr-only">Output language</span>
                  <select
                    aria-label="Output language"
                    value={outputLang}
                    onChange={(e) => setOutputLang(e.target.value as OutputLang)}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm font-normal text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus-visible:outline-indigo-400"
                  >
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </label>
                <p className="hidden pt-2 text-xs leading-5 text-zinc-600 dark:text-zinc-400 lg:block">
                  AI can miss items or misread context. Review the brief before relying on it.
                </p>
              </div>

              <div key={activeTab} data-direction={tabDirection} className="card-enter min-w-0">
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
                      initialStep={questionStep}
                      onStepChange={setQuestionStep}
                      loadingOptions={optionsLoading}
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
                  <div
                    id="panel-review"
                    role="tabpanel"
                    aria-labelledby="tab-review"
                    className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6"
                  >
                    <div className="lg:col-span-5 lg:sticky lg:top-16">
                      <OriginalPanel original={draftText.trim() || state.original} items={state.items} activeId={activeId} />
                    </div>
                    <div className="space-y-4 lg:col-span-7">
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
                      <TrustReportPanel state={effectiveState!} />
                    </div>
                  </div>
                )}


                {activeTab === 'brief' && (
                  <div id="panel-brief" role="tabpanel" aria-labelledby="tab-brief" className="space-y-4">
                    <BriefEditor
                      writtenBrief={writtenBrief}
                      writtenBriefText={writtenBriefText}
                      writtenBriefBusy={writtenBriefBusy}
                      writtenBriefEdited={writtenBriefEdited}
                      unresolvedQuestionCount={roundQuestions.length}
                      missingDecisionCount={view.missing.length}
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
                    <div className="print:hidden">
                      <TrustReportPanel state={effectiveState!} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </div>
        </Suspense>
      </main>

      {scene !== 'intro' && <footer className="relative z-10 border-t border-[#D4D4D8] bg-white dark:border-[#3A3A44] dark:bg-[#151518] print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400 sm:px-6 lg:px-8">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">BriefReady · Team Dry Run</span>
          <span>Data stays in this browser tab and is cleared when the tab closes.</span>
        </div>
      </footer>}

      {guideOpen && (
        <Suspense fallback={null}>
          <HowToUse open={guideOpen} onClose={() => setGuideOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
