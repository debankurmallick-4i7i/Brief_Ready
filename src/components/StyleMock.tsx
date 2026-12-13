import type { StylePick } from '../lib/styleCatalog';

/**
 * A small picture of a style. Photo styles show their mockup file.
 * Styles made by the AI have no photo, so this draws them from their palette.
 */
export function StyleMock({ style, className = '' }: { style: StylePick; className?: string }) {
  if (style.image) {
    return (
      <img
        src={style.image}
        alt={`${style.name} style mockup`}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const bg = style.palette[0] ?? '#ffffff';
  const soft = style.palette[1] ?? '#f4f4f5';
  const ink = style.palette[2] ?? '#0f172a';
  const accent = style.accent;

  const bar = (width: string, color: string, height = 'h-1.5') => (
    <span className={`block ${height} rounded-full`} style={{ backgroundColor: color, width }} />
  );

  return (
    <div
      aria-hidden="true"
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ backgroundColor: bg }}
    >
      {style.layout === 'editorial' && (
        <div className="flex h-full w-full flex-col justify-between p-3">
          <div className="flex items-center justify-between">
            {bar('28%', ink, 'h-1')}
            <div className="flex gap-1">
              <span className="h-1 w-3 rounded-full" style={{ backgroundColor: accent }} />
              <span className="h-1 w-3 rounded-full" style={{ backgroundColor: ink, opacity: 0.35 }} />
              <span className="h-1 w-3 rounded-full" style={{ backgroundColor: ink, opacity: 0.35 }} />
            </div>
          </div>
          <div className="space-y-1.5">
            {bar('82%', ink, 'h-2.5')}
            {bar('58%', ink, 'h-2.5')}
            <span className="block h-2" />
            {bar('70%', ink, 'h-1')}
            {bar('52%', ink, 'h-1')}
          </div>
          <div className="flex items-center gap-2 border-t pt-2" style={{ borderColor: `${ink}33` }}>
            {bar('18%', accent, 'h-1')}
            {bar('12%', ink, 'h-1')}
          </div>
        </div>
      )}

      {style.layout === 'hero' && (
        <div className="flex h-full w-full flex-col justify-between p-3" style={{ backgroundColor: soft }}>
          <div className="flex items-center justify-between">
            {bar('24%', ink, 'h-1')}
            <span className="h-3 w-8 rounded-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="space-y-1.5">
            {bar('76%', ink, 'h-3')}
            {bar('56%', accent, 'h-3')}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-4 w-12 rounded-md" style={{ backgroundColor: ink }} />
            <span className="h-4 w-10 rounded-md border" style={{ borderColor: ink }} />
            <span className="ml-auto h-4 w-4 rounded-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
      )}

      {style.layout === 'cards' && (
        <div className="flex h-full w-full flex-col justify-between p-3" style={{ backgroundColor: bg }}>
          <div className="flex items-center justify-between">
            {bar('30%', ink, 'h-1')}
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-md p-1.5 shadow-sm"
                style={{ backgroundColor: i === 1 ? soft : '#ffffff', border: `1px solid ${ink}14` }}
              >
                <span
                  className="mb-1 block h-4 w-full rounded-sm"
                  style={{ backgroundColor: i === 1 ? accent : `${accent}55` }}
                />
                {bar('90%', ink, 'h-1')}
                <span className="block h-1" />
                {bar('60%', ink, 'h-1')}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-12 rounded-full" style={{ backgroundColor: accent }} />
            <span className="h-3.5 w-8 rounded-full" style={{ backgroundColor: soft }} />
          </div>
        </div>
      )}

      {style.layout === 'split' && (
        <div className="flex h-full w-full">
          <div className="flex w-2/5 flex-col justify-between p-2.5" style={{ backgroundColor: accent }}>
            <span className="h-1 w-6 rounded-full bg-white/80" />
            <span className="h-7 w-7 rounded-full border-2 border-white/70" />
            <div className="space-y-1">
              <span className="block h-1 w-full rounded-full bg-white/70" />
              <span className="block h-1 w-2/3 rounded-full bg-white/50" />
            </div>
          </div>
          <div className="flex w-3/5 flex-col justify-center gap-1.5 p-2.5">
            {bar('85%', ink, 'h-2.5')}
            {bar('55%', ink, 'h-2.5')}
            <span className="mt-1 block">
              {bar('92%', ink, 'h-1')}
            </span>
            {bar('74%', ink, 'h-1')}
            <span className="mt-1 h-3.5 w-10 rounded-md" style={{ backgroundColor: ink }} />
          </div>
        </div>
      )}

      {style.layout === 'dashboard' && (
        <div className="flex h-full w-full">
          <div className="flex w-1/5 flex-col gap-1.5 p-2" style={{ backgroundColor: ink }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
            <span className="mt-1 block h-1 w-full rounded-full bg-white/60" />
            <span className="block h-1 w-3/4 rounded-full bg-white/30" />
            <span className="block h-1 w-2/3 rounded-full bg-white/30" />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-2" style={{ backgroundColor: bg }}>
            <div className="flex gap-1.5">
              <span className="h-2 flex-1 rounded-sm" style={{ backgroundColor: soft }} />
              <span className="h-2 flex-1 rounded-sm" style={{ backgroundColor: soft }} />
            </div>
            <div className="flex flex-1 items-end gap-1 rounded-md p-1.5" style={{ backgroundColor: soft }}>
              {[45, 70, 40, 85, 60, 95].map((h, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-sm"
                  style={{ height: `${h}%`, backgroundColor: i === 5 ? accent : `${accent}77` }}
                />
              ))}
            </div>
            <span className="h-1 w-1/2 rounded-full" style={{ backgroundColor: `${ink}44` }} />
          </div>
        </div>
      )}

      {style.layout === 'gallery' && (
        <div className="flex h-full w-full flex-col justify-between p-2.5" style={{ backgroundColor: ink }}>
          <div className="flex items-center justify-between">
            <span className="h-1 w-8 rounded-full bg-white/80" />
            <span className="h-1 w-4 rounded-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="block rounded-sm"
                style={{
                  height: i === 1 ? '38px' : '30px',
                  backgroundColor: i === 1 ? accent : `${soft}33`,
                }}
              />
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="h-1 w-1/3 rounded-full bg-white/50" />
            <span className="h-1 w-1/5 rounded-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
      )}
    </div>
  );
}
