import { useMemo } from 'react';
import { buildTrustReport } from '../../shared/trustReport';
import type { AnalysisState } from '../../shared/types';
import { AlertIcon, CheckCircleIcon } from './Icons';

export function TrustReportPanel({ state }: { state: AnalysisState }) {
  const report = useMemo(() => buildTrustReport(state), [state]);

  return (
    <section aria-label="Brief trust report" className="ui-card rounded-lg p-4 sm:p-5">
      <div className="ui-header-divider flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Trust report</h3>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{report.notice}</p>
        </div>
        {report.aiOn ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>AI verified by code</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D8] bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-[#3A3A44] dark:bg-[#1C1C21] dark:text-zinc-300">
            <AlertIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            <span>Rules-only mode (AI unavailable)</span>
          </span>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="ui-tile rounded-lg p-2.5">
          <dt className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Total items</dt>
          <dd className="mt-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">{report.totalItems}</dd>
        </div>
        <div className="ui-tile rounded-lg p-2.5">
          <dt className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Quotes verified</dt>
          <dd className="mt-0.5 text-base font-semibold text-emerald-700 dark:text-emerald-400">{report.quotesVerified}</dd>
        </div>
        <div className="ui-tile rounded-lg p-2.5">
          <dt className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">AI claims demoted</dt>
          <dd className="mt-0.5 text-base font-semibold text-amber-700 dark:text-amber-400">{report.demotedCount}</dd>
        </div>
        <div className="ui-tile rounded-lg p-2.5">
          <dt className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Invented removed</dt>
          <dd className="mt-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">{report.inventedRemoved}</dd>
        </div>
      </dl>

      {report.confirmedTraces.length > 0 && (
        <details className="ui-tile mt-3 rounded-lg p-3">
          <summary className="cursor-pointer text-xs font-semibold text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:focus-visible:outline-indigo-400">
            Confirmed provenance ({report.confirmedTraces.length}) — quote, source &amp; verification status
          </summary>
          <ul className="mt-2 space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
            {report.confirmedTraces.map((trace) => (
              <li key={trace.id} className="rounded border border-zinc-200/80 bg-white/70 p-2 dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{trace.claim}</span>
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {trace.status} · {trace.source}
                  </span>
                </div>
                {trace.quote && (
                  <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">Quote: &ldquo;{trace.quote}&rdquo;</p>
                )}
                {trace.aiWording && trace.aiWording !== trace.quote && (
                  <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">AI wording: {trace.aiWording}</p>
                )}
                {trace.caveatOrReason && (
                  <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">Check: {trace.caveatOrReason}</p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {report.demotedClaims.length > 0 && (
        <div className="ui-tile mt-3 rounded-lg p-3">
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Demoted / rejected rewrites (kept out of Confirmed)
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-zinc-700 dark:text-zinc-300">
            {report.demotedClaims.map((d) => (
              <li key={d.id}>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{d.claim}:</span> {d.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
