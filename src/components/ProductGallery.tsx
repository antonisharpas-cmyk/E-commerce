'use client'

/* Product photos.
 *
 *   Phone      one photo at a time, full width: swipe, tap the ‹ › arrows, or
 *              let it move on by itself every 3 seconds (it stops while the
 *              shopper is touching it, when the tab is hidden, and for anyone
 *              who asked their device for reduced motion). Dots show where
 *              you are and jump to a photo.
 *   Tablet +   the photos side by side in a grid.
 *
 * Picking a colour (AddToBag announces it) swaps to that colour's photos —
 * see photosForColour for the rule.
 */

import { useEffect, useState } from 'react'
import { COLOUR_EVENT } from '@/lib/colour-events'
import { photosForColour } from '@/lib/photos'
import { arrowPath, useCarousel } from './useCarousel'

type Img = { src: string; alt: string; colorHex: string | null }

export function ProductGallery({
  images: all,
  initialColour,
  labels,
}: {
  images: Img[]
  initialColour: string | null
  labels: { prev: string; next: string; photo: string }
}) {
  const [colour, setColour] = useState(initialColour)
  const images = photosForColour(all, colour)
  const count = images.length
  const { track, index, go, hold } = useCarousel({ count, everyMs: 3000 })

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
          {images.map((img, i) => (
            <div
              key={img.src}
              className="relative aspect-3/4 w-full shrink-0 snap-center bg-paper-2"
              role="group"
              aria-roledescription="slide"
              aria-label={`${labels.photo} ${i + 1} / ${count}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.alt}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="h-full w-full animate-[photo-in_.35s_ease-out] object-cover"
              />
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button type="button" aria-label={labels.prev} onClick={() => (hold(), go(index - 1))} className={`${arrow} left-3`}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={arrowPath.prev} />
              </svg>
            </button>
            <button type="button" aria-label={labels.next} onClick={() => (hold(), go(index + 1))} className={`${arrow} right-3`}>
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
          <div
            key={img.src}
            className={`relative aspect-3/4 overflow-hidden rounded-2xl bg-paper-2 ${count === 1 ? 'sm:col-span-2' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.src}
              alt={img.alt}
              loading={i < 2 ? 'eager' : 'lazy'}
              decoding="async"
              className="h-full w-full animate-[photo-in_.35s_ease-out] object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
          </div>
        ))}
      </div>
    </>
  )
}
