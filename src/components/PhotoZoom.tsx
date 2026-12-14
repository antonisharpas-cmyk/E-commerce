'use client'

/* ============================================================================
 * Zooming into product photos.
 *
 *   ZoomImage   desktop / tablet: a round + cursor over the photo. Click and it
 *               zooms in to 2.5× right where you clicked, and follows the
 *               mouse so you can look around; the cursor becomes −, and a
 *               second click (or leaving the photo, or Esc) zooms back out.
 *               A small expand button in the corner opens the full-screen
 *               viewer.
 *
 *   PhotoViewer full screen, any device: swipe or use the arrows between
 *               photos; double-tap / double-click a spot, or use − and +, to
 *               zoom from 1× to 4×; drag (or scroll) to move around while
 *               zoomed. ✕ or Esc closes it. Keyboard: ← → between photos,
 *               + and − to zoom.
 * ========================================================================== */

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { arrowPath } from './useCarousel'

export type ZoomLabels = {
  prev: string
  next: string
  photo: string
  zoomIn: string
  zoomOut: string
  fullscreen: string
  close: string
  hint: string
}

type Img = { src: string; alt: string }

const INLINE_SCALE = 2.5
const LEVELS = [1, 1.5, 2, 3, 4]

/* ------------------------------------------------------------- in place -- */

export function ZoomImage({
  img,
  eager,
  labels,
  onExpand,
}: {
  img: Img
  eager: boolean
  labels: ZoomLabels
  onExpand: () => void
}) {
  const [zoomed, setZoomed] = useState(false)
  const pic = useRef<HTMLImageElement>(null)

  /* Straight onto the element: no re-render on every mouse move. */
  const aim = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    if (pic.current) pic.current.style.transformOrigin = `${x.toFixed(1)}% ${y.toFixed(1)}%`
  }

  return (
    <div className="group/zoom relative aspect-3/4 overflow-hidden rounded-2xl bg-paper-2">
      <button
        type="button"
        aria-label={zoomed ? labels.zoomOut : labels.zoomIn}
        aria-pressed={zoomed}
        onClick={(e) => {
          aim(e)
          setZoomed((z) => !z)
        }}
        onMouseMove={zoomed ? aim : undefined}
        onMouseLeave={() => setZoomed(false)}
        onKeyDown={(e) => e.key === 'Escape' && setZoomed(false)}
        className={`block h-full w-full rounded-none ${zoomed ? 'photo-cursor-out' : 'photo-cursor-in'}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={pic}
          src={img.src}
          alt={img.alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          style={{ transform: zoomed ? `scale(${INLINE_SCALE})` : 'none' }}
          className="h-full w-full animate-[photo-in_.35s_ease-out] select-none object-cover transition-transform duration-300 ease-out"
        />
      </button>

      <button
        type="button"
        aria-label={labels.fullscreen}
        onClick={onExpand}
        className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-paper/90 text-ink opacity-0 shadow-[0_2px_10px_rgba(0,0,0,0.14)] backdrop-blur transition-opacity duration-200 group-hover/zoom:opacity-100 focus-visible:opacity-100"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      </button>
    </div>
  )
}

/* ------------------------------------------------------------ full screen -- */

export function PhotoViewer({
  images,
  start,
  labels,
  onClose,
}: {
  images: Img[]
  start: number
  labels: ZoomLabels
  onClose: () => void
}) {
  const count = images.length
  const [index, setIndex] = useState(start)
  const [level, setLevel] = useState(0)
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const slides = useRef<(HTMLDivElement | null)[]>([])
  const closeBtn = useRef<HTMLButtonElement>(null)
  const lastTap = useRef(0)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const zoom = LEVELS[level]

  /* Open on the photo that was tapped; lock the page behind; Esc closes. */
  useEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = start * el.clientWidth
    const html = document.documentElement
    const before = html.style.overflow
    html.style.overflow = 'hidden'
    closeBtn.current?.focus()
    return () => {
      html.style.overflow = before
    }
  }, [start])

  /** Zoom the current photo to `next`, keeping the point at fx, fy (0–1 of the
   *  photo) in the middle of the screen. */
  const zoomTo = useCallback(
    (next: number, fx?: number, fy?: number) => {
      const slide = slides.current[index]
      const pic = slide?.querySelector('img')
      if (!slide || !pic) return
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, next))
      /* Without a tap point, keep whatever is in the middle now. */
      const cx = fx ?? (slide.scrollLeft + slide.clientWidth / 2) / Math.max(1, slide.scrollWidth)
      const cy = fy ?? (slide.scrollTop + slide.clientHeight / 2) / Math.max(1, slide.scrollHeight)
      const aspect = (pic.naturalWidth || 3) / (pic.naturalHeight || 4)
      const w = Math.min(slide.clientWidth, slide.clientHeight * aspect)
      setFit({ w, h: w / aspect })
      setLevel(clamped)
      requestAnimationFrame(() => {
        slide.scrollLeft = cx * slide.scrollWidth - slide.clientWidth / 2
        slide.scrollTop = cy * slide.scrollHeight - slide.clientHeight / 2
      })
    },
    [index],
  )

  const goTo = useCallback(
    (i: number) => {
      const el = track.current
      if (!el) return
      const next = ((i % count) + count) % count
      setLevel(0)
      setIndex(next)
      /* Past the last photo (or before the first), cut straight to the other
         end instead of rewinding through every photo in between. */
      const wraps = next !== i
      el.scrollTo({ left: next * el.clientWidth, behavior: wraps ? 'auto' : 'smooth' })
    },
    [count],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' && level === 0) goTo(index + 1)
      else if (e.key === 'ArrowLeft' && level === 0) goTo(index - 1)
      else if (e.key === '+' || e.key === '=') zoomTo(level + 1)
      else if (e.key === '-') zoomTo(level - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, goTo, zoomTo, index, level])

  /* Swiping between photos keeps the counter right. */
  const onTrackScroll = () => {
    const el = track.current
    if (!el || level > 0) return
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
    if (i !== index) setIndex(i)
  }

  /* Double-tap / double-click: zoom in on that spot, or back out. */
  const onTap = (e: React.MouseEvent<HTMLImageElement>) => {
    const now = Date.now()
    if (now - lastTap.current > 320) {
      lastTap.current = now
      return
    }
    lastTap.current = 0
    if (level > 0) return zoomTo(0)
    const r = e.currentTarget.getBoundingClientRect()
    zoomTo(3, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }

  /* Drag to look around a zoomed photo with a mouse (touch scrolls natively). */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (level === 0 || e.pointerType !== 'mouse') return
    const s = e.currentTarget
    drag.current = { x: e.clientX, y: e.clientY, left: s.scrollLeft, top: s.scrollTop }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    e.currentTarget.scrollLeft = d.left - (e.clientX - d.x)
    e.currentTarget.scrollTop = d.top - (e.clientY - d.y)
  }
  const endDrag = () => {
    drag.current = null
  }

  const round =
    'grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-ink transition-colors hover:border-ink disabled:opacity-35 disabled:hover:border-line'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.fullscreen}
      className="fixed inset-0 z-[100] flex animate-[photo-in_.2s_ease-out] flex-col bg-paper"
    >
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <span className="text-sm tabular-nums text-muted">
          {index + 1} / {count}
        </span>
        <button ref={closeBtn} type="button" aria-label={labels.close} onClick={onClose} className={round}>
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div
        ref={track}
        onScroll={onTrackScroll}
        className={`flex min-h-0 flex-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${level > 0 ? 'overflow-hidden' : 'overflow-x-auto'}`}
      >
        {images.map((img, i) => {
          const active = i === index && level > 0 && fit
          return (
            <div
              key={img.src}
              ref={(el) => {
                slides.current[i] = el
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              className={`flex h-full w-full shrink-0 snap-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                active ? 'cursor-grab overflow-auto active:cursor-grabbing' : 'overflow-hidden'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.alt}
                draggable={false}
                onClick={onTap}
                style={active ? { width: fit.w * zoom, height: fit.h * zoom, maxWidth: 'none', maxHeight: 'none' } : undefined}
                className={`m-auto select-none object-contain ${
                  active ? 'photo-cursor-out' : 'photo-cursor-in max-h-full max-w-full'
                }`}
              />
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-center gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {count > 1 && (
          <button type="button" aria-label={labels.prev} onClick={() => goTo(index - 1)} className={round}>
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={arrowPath.prev} />
            </svg>
          </button>
        )}
        <div className="flex items-center gap-1 rounded-full border border-line bg-paper p-1">
          <button
            type="button"
            aria-label={labels.zoomOut}
            onClick={() => zoomTo(level - 1)}
            disabled={level === 0}
            className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-paper-2 disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
              <path d="M6 12h12" />
            </svg>
          </button>
          <span className="w-12 text-center text-xs font-medium tabular-nums" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label={labels.zoomIn}
            onClick={() => zoomTo(level + 1)}
            disabled={level === LEVELS.length - 1}
            className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-paper-2 disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
              <path d="M12 6v12M6 12h12" />
            </svg>
          </button>
        </div>
        {count > 1 && (
          <button type="button" aria-label={labels.next} onClick={() => goTo(index + 1)} className={round}>
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={arrowPath.next} />
            </svg>
          </button>
        )}
      </div>
      <p className="pb-3 text-center text-xs text-muted sm:hidden">{labels.hint}</p>
    </div>,
    document.body,
  )
}
