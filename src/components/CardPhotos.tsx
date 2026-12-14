'use client'

/* ============================================================================
 * The photos on a product card.
 *
 *   Mouse      point at the card and it moves to the next photo straight
 *              away, then on every 2.5 seconds while the pointer stays; the
 *              ‹ › arrows appear for stepping by hand. Leaving the card puts
 *              the first photo back.
 *   Touch      swipe the photo, tap the small arrows, or watch it move on by
 *              itself every 3 seconds while the card is on screen (each card
 *              starts at its own moment, so a grid does not flip in unison).
 *
 * The photo itself is the link to the product; the arrows and dots are
 * buttons beside it, so stepping through never opens the page by accident.
 * ========================================================================== */

import Link from 'next/link'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { arrowPath, useCarousel } from './useCarousel'

type Img = { src: string; alt: string }

const HOVER_MS = 2500
const TOUCH_MS = 3000

/* "This device has no mouse" — read straight from the browser, so the first
   render on the server (and before hydration) assumes a mouse. */
const TOUCH_QUERY = '(hover: none)'
function subscribeTouch(onChange: () => void) {
  const query = window.matchMedia(TOUCH_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const isTouch = () => window.matchMedia(TOUCH_QUERY).matches
const assumeMouse = () => false

export function CardPhotos({
  images,
  href,
  priority = false,
  dim = false,
  labels,
  children,
}: {
  images: Img[]
  href: string
  priority?: boolean
  /** Sold out: the photo softens a little. */
  dim?: boolean
  labels: { prev: string; next: string; photo: string }
  /** Badges and bands laid over the photo. */
  children?: ReactNode
}) {
  const count = images.length
  const box = useRef<HTMLDivElement>(null)
  const hovering = useRef(false)
  const onScreen = useRef(false)
  const touch = useSyncExternalStore(subscribeTouch, isTouch, assumeMouse)

  const { track, index, go, next, prev, hold, current, strip } = useCarousel({
    count,
    everyMs: touch ? TOUCH_MS : HOVER_MS,
    shouldAdvance: () => (touch ? onScreen.current : hovering.current),
    stagger: touch ? 1500 : 0,
  })

  /* On touch, whether the card is in view. */
  useEffect(() => {
    const el = box.current
    let observer: IntersectionObserver | null = null
    if (el && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => (onScreen.current = entry.isIntersecting), { threshold: 0.6 })
      observer.observe(el)
    }
    return () => observer?.disconnect()
  }, [])

  const enter = () => {
    if (touch || count < 2) return
    hovering.current = true
    if (current() === 0) next()
  }
  const leave = () => {
    if (touch) return
    hovering.current = false
    go(0)
  }

  const arrow =
    'absolute top-1/2 z-10 grid -translate-y-1/2 place-items-center rounded-full bg-paper/90 text-ink shadow-[0_2px_10px_rgba(0,0,0,0.14)] backdrop-blur transition-all duration-200 active:scale-95 ' +
    'h-7 w-7 opacity-100 sm:h-9 sm:w-9 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/photos:pointer-events-auto [@media(hover:hover)]:group-hover/photos:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100'

  return (
    <div
      ref={box}
      className="group/photos relative aspect-3/4 overflow-hidden rounded-2xl bg-paper-2"
      onMouseEnter={enter}
      onMouseLeave={leave}
      onPointerDown={hold}
      onTouchStart={hold}
    >
      <Link href={href} className="block h-full">
        {count === 0 ? (
          <div className="grid h-full place-items-center text-muted label">No image</div>
        ) : (
          <div
            ref={track}
            className={`flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${dim ? 'opacity-80 saturate-[.85]' : ''}`}
          >
            {strip.map(({ photo, copy }, slide) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${slide}-${images[photo].src}`}
                src={images[photo].src}
                alt={photo === 0 && !copy ? images[photo].alt : ''}
                aria-hidden={copy || undefined}
                loading={priority && photo === 0 && !copy ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                className="h-full w-full shrink-0 snap-center object-cover"
              />
            ))}
          </div>
        )}
      </Link>

      {children}

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label={labels.prev}
            onClick={() => (hold(), prev())}
            className={`${arrow} left-2`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={arrowPath.prev} />
            </svg>
          </button>
          <button
            type="button"
            aria-label={labels.next}
            onClick={() => (hold(), next())}
            className={`${arrow} right-2`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={arrowPath.next} />
            </svg>
          </button>
          <div className={`pointer-events-none absolute inset-x-0 flex justify-center gap-1 ${dim ? 'bottom-11' : 'bottom-2.5'}`} aria-hidden>
            {images.map((img, i) => (
              <span
                key={img.src}
                className={`h-1 rounded-full transition-all duration-300 ${i === index ? 'w-4 bg-ink' : 'w-1 bg-ink/30'}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
