/* ============================================================================
 * Free delivery, in the bag.
 *
 *   Not there yet   a clean card: a delivery van, how much more to add, and a
 *                   bar filling towards the threshold.
 *   Unlocked        a small celebration: a dark card, a green badge that pops
 *                   in with a burst of confetti, and a shine across it — so
 *                   nobody can miss that delivery is now free.
 *
 * Pure CSS motion (keyframes in globals.css), no JavaScript, and none of it
 * for anyone who asked their device for reduced motion. The confetti pieces
 * have fixed positions, so the server and the browser draw the same thing.
 * ========================================================================== */

const VAN = (
  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6.5h10.5v9H3zM13.5 9.5h3.6l2.9 3v3h-6.5" />
    <circle cx="7" cy="17" r="1.8" />
    <circle cx="17" cy="17" r="1.8" />
  </svg>
)

/* Where each piece flies to (px from the badge), its turn and colour. */
const CONFETTI: [number, number, number, string][] = [
  [-34, -26, 40, '#34d399'],
  [-20, -38, -25, '#fbbf24'],
  [0, -44, 70, '#f472b6'],
  [22, -36, -50, '#60a5fa'],
  [36, -20, 15, '#34d399'],
  [40, 4, -70, '#fbbf24'],
  [30, 26, 35, '#f472b6'],
  [8, 38, -15, '#ffffff'],
  [-16, 36, 60, '#60a5fa'],
  [-34, 20, -40, '#fbbf24'],
  [-42, -4, 20, '#ffffff'],
  [-8, -30, -80, '#34d399'],
]

export function FreeDelivery({
  unlocked,
  progress,
  labels,
}: {
  unlocked: boolean
  /** 0–1, how far towards the threshold. */
  progress: number
  labels: { title: string; sub: string; remaining: string }
}) {
  if (unlocked) {
    return (
      <div
        role="status"
        className="relative mt-6 overflow-hidden rounded-2xl bg-ink px-5 py-4 text-paper shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)] sm:px-6 sm:py-5"
      >
        {/* the shine that sweeps across once */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent motion-safe:animate-[shine_1.6s_ease-out_.35s_both]"
        />
        <div className="relative flex items-center gap-4">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#34d399] text-ink motion-safe:animate-[badge-pop_.55s_cubic-bezier(.2,1.6,.4,1)_both]">
            {VAN}
            {CONFETTI.map(([x, y, r, colour], i) => (
              <span
                key={i}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-1 rounded-[1px] opacity-0 motion-safe:animate-[confetti_1.15s_cubic-bezier(.15,.7,.3,1)_both]"
                style={
                  {
                    background: colour,
                    animationDelay: `${0.15 + (i % 4) * 0.04}s`,
                    '--x': `${x * 1.9}px`,
                    '--y': `${y * 1.4}px`,
                    '--r': `${r * 4}deg`,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold tracking-tight sm:text-base">{labels.title}</p>
            <p className="mt-0.5 text-xs text-paper/70 sm:text-[13px]">{labels.sub}</p>
          </div>
          <span className="ml-auto hidden shrink-0 rounded-full bg-[#34d399]/15 px-3 py-1.5 text-xs font-semibold text-[#34d399] sm:inline-flex">
            €0
          </span>
        </div>
      </div>
    )
  }

  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  return (
    <div className="mt-6 rounded-2xl border border-line bg-paper px-5 py-4 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2 text-ink">{VAN}</span>
        <p className="text-sm font-medium">{labels.remaining}</p>
        <span className="ml-auto text-xs tabular-nums text-muted">{pct}%</span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-paper-2"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={labels.remaining}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-ink/60 to-ink transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
