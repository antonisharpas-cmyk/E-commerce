'use client'

/* ============================================================================
 * One row of photos that moves by itself, by arrow, by dot or by swipe —
 * round and round, always in the direction you asked.
 *
 * The row is a native scroll-snap strip, so a swipe on a phone or a trackpad
 * is the browser's own gesture; the arrows and the timer just scroll it.
 *
 * It loops like a circle: the strip carries a copy of the last photo before
 * the first, and a copy of the first after the last.
 *
 *     [3′] 1 2 3 [1′]
 *
 * "Next" on 3 slides on to 1′ — forwards, like every other step — and the
 * moment it settles the strip jumps, invisibly, to the real 1. "Previous" on
 * 1 does the same the other way, through 3′. So the last photo is never
 * followed by a rewind through all the others.
 *
 * The timer only moves the row when `shouldAdvance()` says so, and never
 *   · in a background tab,
 *   · for a few seconds after the shopper has touched it themselves,
 *   · for anyone who asked their device for reduced motion,
 *   · while the row is not on screen (display: none).
 *
 * Shared by the product page gallery and the product cards.
 * ========================================================================== */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const PAUSE_AFTER_TOUCH_MS = 8000
/** How long the strip must be still before a copy is swapped for the real
 *  photo — long enough that a smooth scroll or a swipe has finished. */
const SETTLE_MS = 110

const mod = (n: number, m: number) => ((n % m) + m) % m

/** Which photo each slide of the strip shows: [last, 0, 1, …, last, 0]. */
export function loopStrip(count: number): { photo: number; copy: boolean }[] {
  if (count < 2) return Array.from({ length: count }, (_, i) => ({ photo: i, copy: false }))
  return [
    { photo: count - 1, copy: true },
    ...Array.from({ length: count }, (_, i) => ({ photo: i, copy: false })),
    { photo: 0, copy: true },
  ]
}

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
  const loop = count > 1
  /* Where the strip is heading (a slide of the strip, copies included), so
     quick clicks build on each other instead of on a half-finished scroll. */
  const target = useRef(loop ? 1 : 0)
  const advanceRef = useRef(shouldAdvance)
  useEffect(() => {
    advanceRef.current = shouldAdvance
  })

  const slideAt = useCallback(() => {
    const el = track.current
    return el ? Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) : 0
  }, [])
  const photoOf = useCallback((slide: number) => (loop ? mod(slide - 1, count) : slide), [loop, count])

  /** The photo showing now (0-based, copies count as what they show). */
  const current = useCallback(() => photoOf(slideAt()), [photoOf, slideAt])

  const scrollToSlide = useCallback(
    (slide: number, smooth: boolean) => {
      const el = track.current
      if (!el) return
      target.current = slide
      el.scrollTo({ left: slide * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
      setIndex(photoOf(slide))
    },
    [photoOf],
  )

  /** Standing on a copy? Swap to the real photo it shows, without a sound. */
  const unCopy = useCallback(() => {
    const el = track.current
    if (!el || !loop) return
    const slide = slideAt()
    const real = slide <= 0 ? count : slide >= count + 1 ? 1 : slide
    if (real !== slide) el.scrollTo({ left: real * el.clientWidth, behavior: 'auto' })
    target.current = real
  }, [loop, count, slideAt])

  /* Start on the real first photo — before the first paint, so the copy of
     the last one never flashes up. Again whenever the photos change. */
  useLayoutEffect(() => {
    const el = track.current
    if (!el) return
    el.scrollTo({ left: (loop ? 1 : 0) * el.clientWidth, behavior: 'auto' })
    target.current = loop ? 1 : 0
  }, [loop, count])

  /* Keep the dots right while it moves, and leave it on a real photo when
     it stops. */
  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    let settle: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setIndex(current()))
      clearTimeout(settle)
      settle = setTimeout(unCopy, SETTLE_MS)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      clearTimeout(settle)
    }
  }, [current, unCopy])

  /** One step forwards (+1) or back (−1), always moving that way. */
  const step = useCallback(
    (dir: 1 | -1) => {
      const el = track.current
      if (!el || count < 2) return
      let from = target.current
      /* Still on a copy from the last step: hop to its real photo first. */
      if (from >= count + 1) from = 1
      else if (from <= 0) from = count
      if (from !== target.current) el.scrollTo({ left: from * el.clientWidth, behavior: 'auto' })
      scrollToSlide(from + dir, true)
    },
    [count, scrollToSlide],
  )

  /** Straight to photo `i` (a dot, a reset). */
  const go = useCallback(
    (i: number, smooth = true) => {
      if (!count) return
      scrollToSlide(loop ? mod(i, count) + 1 : mod(i, count), smooth)
    },
    [count, loop, scrollToSlide],
  )

  useEffect(() => {
    if (count < 2 || everyMs <= 0) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() < pausedUntil.current) return
      const el = track.current
      if (!el || el.offsetParent === null) return
      if (!advanceRef.current()) return
      step(1)
    }
    let id: ReturnType<typeof setInterval> | undefined
    const start = setTimeout(() => (id = setInterval(tick, everyMs)), stagger ? Math.floor(Math.random() * stagger) : 0)
    return () => {
      clearTimeout(start)
      clearInterval(id)
    }
  }, [count, everyMs, step, stagger])

  /** The shopper is in charge for a while. */
  const hold = useCallback(() => {
    pausedUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS
  }, [])

  return {
    track,
    index,
    go,
    next: () => step(1),
    prev: () => step(-1),
    hold,
    current,
    strip: loopStrip(count),
  }
}

/** The round ‹ › buttons both carousels use. */
export const arrowPath = { prev: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7' }
