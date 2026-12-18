import { useMemo } from 'react';
import {
  evaluateRealityCheck,
  type RealityVerdict,
} from '../../shared/realityCheck';
import type { AnalysisState, View } from '../../shared/types';
import { AlertIcon, CheckCircleIcon, QuestionCircleIcon } from './Icons';

export interface RealityCheckPanelProps {
  state: AnalysisState;
  view: View;
  hourlyRate: string;
  hoursPerWeek: string;
  onChangeHourlyRate: (value: string) => void;
  onChangeHoursPerWeek: (value: string) => void;
  onJumpToDecision: (decisionId: 'budget' | 'deadline') => void;
}

const VERDICT_META: Record<
  RealityVerdict,
  { label: string; badgeClass: string; icon: 'ok' | 'warn' | 'unknown' }
> = {
  fits: {
    label: 'Fits',
    badgeClass: 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: 'ok',
  },
  tight: {
    label: 'Tight',
    badgeClass: 'border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300',
    icon: 'warn',
  },
  conflict: {
    label: 'Conflict',
    badgeClass: 'border border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-300',
    icon: 'warn',
  },
  cannot_tell: {
    label: 'Cannot tell',
    badgeClass: 'border border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    icon: 'unknown',
  },
};

function VerdictBadge({ verdict }: { verdict: RealityVerdict }) {
  const meta = VERDICT_META[verdict];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
      {meta.icon === 'ok' ? (
        <CheckCircleIcon className="h-3.5 w-3.5" />
      ) : meta.icon === 'warn' ? (
        <AlertIcon className="h-3.5 w-3.5" />
      ) : (
        <QuestionCircleIcon className="h-3.5 w-3.5" />
      )}
      <span>{meta.label}</span>
    </span>
  );
}

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Lazy-loaded rule-based reality check in Review: compares confirmed scope against
 * stated budget & deadline, always labelled "Estimate, not a requirement".
 */
export function RealityCheckPanel({
  state,
  view,
  hourlyRate,
  hoursPerWeek,
  onChangeHourlyRate,
  onChangeHoursPerWeek,
  onJumpToDecision,
}: RealityCheckPanelProps) {
  const rateNum = parsePositiveNumber(hourlyRate);
  const hoursNum = parsePositiveNumber(hoursPerWeek);

  const report = useMemo(
    () =>
      evaluateRealityCheck({
        state,
        view,
        hourlyRate: rateNum,
        hoursPerWeek: hoursNum,
      }),
    [state, view, rateNum, hoursNum],
  );

  const currencyLabel = report.budget.currency ?? '₹ / INR';
  const ratePlaceholder =
    report.budget.currency === 'USD'
      ? 'e.g. $40 (optional)'
      : report.budget.currency === 'EUR'
        ? 'e.g. €35 (optional)'
        : 'e.g. ₹1,500 (optional)';

  return (
    <section
      aria-label="Scope, budget, and deadline reality check"
      className="ui-card rounded-lg p-4 sm:p-6"
    >
      <div className="ui-header-divider flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Reality check</h2>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
              {report.estimateLabel}
            </span>
            <VerdictBadge verdict={report.overall} />
          </div>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Compares confirmed scope only against stated budget and deadline (rule-based; no AI guessing).
          </p>
        </div>

        <div className="shrink-0 text-left">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Confirmed scope effort</p>
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {report.effort.totalMaxHours === 0 ? (
              'No confirmed scope yet'
            ) : (
              <>
                {report.effort.totalMinHours}–{report.effort.totalMaxHours} hrs{' '}
                <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">(est.)</span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Optional capacity & rate inputs (memory only, no defaults) */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          <span>Your hourly rate ({currencyLabel}, optional)</span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={hourlyRate}
            onChange={(e) => onChangeHourlyRate(e.target.value)}
            placeholder={ratePlaceholder}
            className="mt-1 w-full rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] px-3 py-1.5 text-sm text-zinc-900 focus:border-indigo-600 focus:bg-white focus:outline-2 focus:outline-indigo-600 dark:border-[#3A3A44] dark:bg-[#1C1C21] dark:text-zinc-100 dark:focus:border-indigo-400 dark:focus:bg-[#1C1C21] dark:focus:outline-indigo-400"
          />
        </label>
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          <span>Hours per week available (optional)</span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={hoursPerWeek}
            onChange={(e) => onChangeHoursPerWeek(e.target.value)}
            placeholder="e.g. 25 (optional)"
            className="mt-1 w-full rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] px-3 py-1.5 text-sm text-zinc-900 focus:border-indigo-600 focus:bg-white focus:outline-2 focus:outline-indigo-600 dark:border-[#3A3A44] dark:bg-[#1C1C21] dark:text-zinc-100 dark:focus:border-indigo-400 dark:focus:bg-[#1C1C21] dark:focus:outline-indigo-400"
          />
        </label>
      </div>

      {/* Budget & Deadline checks */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[
          { title: 'Budget check', check: report.budgetCheck, jumpLabel: 'Answer budget question' },
          { title: 'Deadline check', check: report.deadlineCheck, jumpLabel: 'Answer deadline question' },
        ].map(({ title, check, jumpLabel }) => (
          <div key={title} className="ui-tile rounded-lg p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">{title}</h3>
              <VerdictBadge verdict={check.verdict} />
            </div>
            <p className="mt-1.5 text-xs leading-5 text-zinc-800 dark:text-zinc-200">{check.reason}</p>
            {check.quote && (
              <p className="mt-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                Client words: &ldquo;{check.quote}&rdquo;
              </p>
            )}
            {check.verdict === 'cannot_tell' && (
              <button
                type="button"
                onClick={() => onJumpToDecision(check.relatedDecisionId)}
                className="mt-2 inline-flex items-center rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-indigo-800 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
              >
                {jumpLabel}
              </button>
            )}
          </div>
        ))}
      </div>

      {report.suggestions.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800/70 dark:bg-amber-950/60">
          <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">Options for the developer (suggestions, not requirements)</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-900 dark:text-amber-300">
            {report.suggestions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Collapsed by default details */}
      <details className="ui-tile mt-3 rounded-lg">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-400 dark:focus-visible:outline-indigo-400">
          Effort breakdown &amp; assumptions ({report.effort.items.length} item
          {report.effort.items.length === 1 ? '' : 's'})
        </summary>
        <div className="border-t border-zinc-200 px-3 py-2.5 text-xs text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
          <p className="font-medium text-indigo-900 dark:text-indigo-300">{report.estimateLabel}</p>
          {report.effort.items.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {report.effort.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-100 pb-1 last:border-b-0 dark:border-zinc-800">
                  <div>
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">{item.label}</span>{' '}
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">(&ldquo;{item.sourceQuote}&rdquo;)</span>
                  </div>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.minHours}–{item.maxHours} hrs
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">No confirmed deliverables matched an estimate rule yet.</p>
          )}
          <p className="mt-2 text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
            <strong>Assumptions:</strong> {report.assumptions}
          </p>
        </div>
      </details>
    </section>
  );
}
