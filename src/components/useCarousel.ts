'use client'

/* ============================================================================
 * One row of photos that moves by itself, by arrow, by dot or by swipe.
 *
 * The row is a native scroll-snap strip, so a swipe on a phone or a trackpad
 * is the browser's own gesture; the arrows and the timer just scroll it.
 * Shared by the product page gallery and the product cards.
 *
 * The timer only moves the row when `shouldAdvance()` says so, and never
 *   · in a background tab,
 *   · for a few seconds after the shopper has touched it themselves,
 *   · for anyone who asked their device for reduced motion,
 *   · while the row is not on screen (display: none).
 * ========================================================================== */

import { useCallback, useEffect, useRef, useState } from 'react'

const PAUSE_AFTER_TOUCH_MS = 8000

export function useCarousel({
  count,
  everyMs,
  shouldAdvance = () => true,
  stagger = 0,
}: {
  count: number
  everyMs: number
  shouldAdvance?: () => boolean
  /** Start the timer up to this many ms late, at random, so several on one
   *  screen do not all turn over in the same instant. */
  stagger?: number
}) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const pausedUntil = useRef(0)
  const advanceRef = useRef(shouldAdvance)
  useEffect(() => {
    advanceRef.current = shouldAdvance
  })

  const current = useCallback(() => {
    const el = track.current
    return el ? Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) : 0
  }, [])

  const go = useCallback(
    (i: number, smooth = true) => {
      const el = track.current
      if (!el || !count) return
      const next = ((i % count) + count) % count
      el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
      setIndex(next)
    },
    [count],
  )

  /* Keep the dots right when the shopper swipes. */
  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setIndex(current()))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [current])

  useEffect(() => {
    if (count < 2 || everyMs <= 0) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() < pausedUntil.current) return
      const el = track.current
      if (!el || el.offsetParent === null) return
      if (!advanceRef.current()) return
      go(current() + 1)
    }
    let id: ReturnType<typeof setInterval> | undefined
    const start = setTimeout(() => (id = setInterval(tick, everyMs)), stagger ? Math.floor(Math.random() * stagger) : 0)
    return () => {
      clearTimeout(start)
      clearInterval(id)
    }
  }, [count, everyMs, go, current, stagger])

  /** The shopper is in charge for a while. */
  const hold = useCallback(() => {
    pausedUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS
  }, [])

  return { track, index, go, hold, current }
}

/** The round ‹ › buttons both carousels use. */
export const arrowPath = { prev: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7' }
