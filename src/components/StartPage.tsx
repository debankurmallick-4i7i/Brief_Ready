import type { StylePick } from '../lib/styleCatalog';
import { StyleMock } from './StyleMock';
import type { StylePlatform } from './StyleCatalog';

/**
 * The page after a style pick. No copy step: the client already said
 * website or app, so this page shows that start and the next steps.
 */
export function StartPage({
  style,
  platform,
  requestText,
  onBack,
  onContinue,
}: {
  style: StylePick;
  platform: StylePlatform;
  requestText: string;
  onBack: () => void;
  onContinue: () => void;
}) {
  const isApp = platform === 'apk';
  const platformName = isApp ? 'Android app (APK)' : 'Website';
  const snippet = requestText.trim().slice(0, 220);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          ← Change style
        </button>
        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
          {platformName}
        </span>
      </div>

      <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">Your start</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-2xl">
          {isApp ? 'Android app' : 'Website'} in {style.name}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{style.blurb}</p>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          {/* Live picture of the chosen style in its frame */}
          <div>
            {isApp ? (
              <div className="mx-auto w-full max-w-[300px] rounded-[1.5rem] border-[6px] border-zinc-900 bg-zinc-900">
                <div className="relative overflow-hidden rounded-[1.1rem] bg-white">
                  <div className="flex h-5 items-center justify-center bg-zinc-900">
                    <span className="h-1 w-10 rounded-full bg-zinc-700" />
                  </div>
                  <div className="aspect-[9/16] w-full">
                    <StyleMock style={style} />
                  </div>
                  <div className="flex items-center justify-around border-t border-zinc-200 bg-white py-1.5">
                    <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: style.accent }} />
                    <span className="h-1.5 w-6 rounded-full bg-zinc-300" />
                    <span className="h-1.5 w-6 rounded-full bg-zinc-300" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
                <div className="flex items-center gap-1.5 border-b border-zinc-200 bg-zinc-100 px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 flex-1 truncate rounded bg-white px-2 py-0.5 text-[10px] text-zinc-500">
                    yoursite.com
                  </span>
                </div>
                <div className="aspect-video w-full">
                  <StyleMock style={style} />
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Colours</span>
              {style.palette.map((color) => (
                <span
                  key={color}
                  title={color}
                  className="h-5 w-5 rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700"
                  style={{ backgroundColor: color }}
                />
              ))}
              {style.fonts && <span className="text-xs text-zinc-500 dark:text-zinc-400">· {style.fonts}</span>}
            </div>
          </div>

          <aside className="space-y-3">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Good for</p>
              <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">{style.bestFor}</p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Your request</p>
              <p className="mt-1 text-xs leading-5 text-zinc-700 dark:text-zinc-300">
                {snippet || 'No request text yet.'}
                {requestText.trim().length > snippet.length ? '…' : ''}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">What happens next</p>
              <ol className="mt-2 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
                <li className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">1</span>
                  <span>Style chosen: {style.name}</span>
                </li>
                <li className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">2</span>
                  <span>Review the project summary with your chosen style.</span>
                </li>
                <li className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-zinc-200 text-[11px] font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">3</span>
                  <span>Copy the summary or open it in Gmail.</span>
                </li>
              </ol>
            </div>

              <button
                type="button"
                onClick={onContinue}
                className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-500"
              >
                Next
              </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Pick another style
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
