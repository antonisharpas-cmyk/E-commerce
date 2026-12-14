'use client'

/* Product photos.
 *
 *   Phone      one photo at a time, full width: swipe, tap the ‹ › arrows, or
 *              let it move on by itself every 3 seconds (it stops while the
 *              shopper is touching it, when the tab is hidden, and for anyone
 *              who asked their device for reduced motion). Dots show where
 *              you are and jump to a photo.
 *   Tablet +   the photos side by side in a grid; click one to zoom in place
 *              (see ZoomImage).
 *   Any        tap a phone photo, or the expand button, for the full-screen
 *              viewer with − / + zoom (see PhotoViewer).
 *
 * Picking a colour (AddToBag announces it) swaps to that colour's photos —
 * see photosForColour for the rule.
 */

import { useEffect, useState } from 'react'
import { COLOUR_EVENT } from '@/lib/colour-events'
import { photosForColour } from '@/lib/photos'
import { arrowPath, useCarousel } from './useCarousel'
import { PhotoViewer, ZoomImage, type ZoomLabels } from './PhotoZoom'

type Img = { src: string; alt: string; colorHex: string | null }

export function ProductGallery({
  images: all,
  initialColour,
  labels,
}: {
  images: Img[]
  initialColour: string | null
  labels: ZoomLabels
}) {
  const [colour, setColour] = useState(initialColour)
  const images = photosForColour(all, colour)
  const count = images.length
  const [viewing, setViewing] = useState<number | null>(null)
  const { track, index, go, next, prev, hold, strip } = useCarousel({
    count,
    everyMs: 3000,
    /* Stand still while the shopper is looking at a photo full screen. */
    shouldAdvance: () => viewing === null,
  })

  /* A new colour starts again at its first photo. */
  useEffect(() => {
    const onColour = (e: Event) => {
      const hex = (e as CustomEvent<{ hex: string | null }>).detail?.hex ?? null
      setColour(hex)
      go(0, false)
    }
    window.addEventListener(COLOUR_EVENT, onColour)
    return () => window.removeEventListener(COLOUR_EVENT, onColour)
  }, [go])

  const arrow =
    'absolute top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-paper/90 text-ink shadow-[0_4px_14px_rgba(0,0,0,0.15)] backdrop-blur transition-transform active:scale-95'

  return (
    <>
      {/* ---------------------------------------------------- phone -- */}
      <div className="relative sm:hidden" onPointerDown={hold} onTouchStart={hold}>
        <div
          ref={track}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-roledescription="carousel"
        >
          {strip.map(({ photo: i, copy }, slide) => {
            const img = images[i]
            return (
              <div
                key={`${slide}-${img.src}`}
                className="relative aspect-3/4 w-full shrink-0 snap-center bg-paper-2"
                role={copy ? undefined : 'group'}
                aria-roledescription={copy ? undefined : 'slide'}
                aria-label={copy ? undefined : `${labels.photo} ${i + 1} / ${count}`}
                aria-hidden={copy || undefined}
              >
                <button
                  type="button"
                  tabIndex={copy ? -1 : undefined}
                  aria-label={`${labels.fullscreen} — ${labels.photo} ${i + 1}`}
                  onClick={() => setViewing(i)}
                  className="block h-full w-full rounded-none"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.src}
                    alt={copy ? '' : img.alt}
                    loading={i === 0 && !copy ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    className="h-full w-full animate-[photo-in_.35s_ease-out] object-cover"
                  />
                </button>
              </div>
            )
          })}
        </div>

        {count > 1 && (
          <>
            <button type="button" aria-label={labels.prev} onClick={() => (hold(), prev())} className={`${arrow} left-3`}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={arrowPath.prev} />
              </svg>
            </button>
            <button type="button" aria-label={labels.next} onClick={() => (hold(), next())} className={`${arrow} right-3`}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={arrowPath.next} />
              </svg>
            </button>
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {images.map((img, i) => (
                <button
                  key={img.src}
                  type="button"
                  aria-label={`${labels.photo} ${i + 1}`}
                  aria-current={i === index}
                  onClick={() => (hold(), go(i))}
                  className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-ink' : 'w-1.5 bg-ink/30'}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* ------------------------------------------------ tablet + -- */}
      <div className="hidden gap-2 sm:grid sm:grid-cols-2">
        {images.map((img, i) => (
          <div key={img.src} className={count === 1 ? 'sm:col-span-2' : ''}>
            <ZoomImage img={img} eager={i < 2} labels={labels} onExpand={() => setViewing(i)} />
          </div>
        ))}
      </div>

      {viewing !== null && (
        <PhotoViewer images={images} start={viewing} labels={labels} onClose={() => setViewing(null)} />
      )}
    </>
  )
}
