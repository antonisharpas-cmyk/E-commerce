'use client'

/* The bag link in the header, with a live item count.
 *
 * It starts from the count the server rendered, then follows `bag:count`
 * events (lib/bag-events.ts) sent by Add to bag and the bag page as soon as
 * the server confirms a change. A fresh server render (navigation, refresh)
 * also resets it, so it can never drift from the real bag for long. */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { BAG_EVENT } from '@/lib/bag-events'

/** The bag count: the server's number, then live `bag:count` events. */
function useBagCount(initialCount: number) {
  const [count, setCount] = useState(initialCount)
  const [seen, setSeen] = useState(initialCount)
  /* A new server count wins (adjusting state during render, not in an effect). */
  if (initialCount !== seen) {
    setSeen(initialCount)
    setCount(initialCount)
  }
  useEffect(() => {
    const on = (e: Event) => {
      const n = (e as CustomEvent<{ count?: number }>).detail?.count
      if (typeof n === 'number') setCount(n)
    }
    window.addEventListener(BAG_EVENT, on)
    return () => window.removeEventListener(BAG_EVENT, on)
  }, [])
  return count
}

export function HeaderBag({ locale, initialCount, className = '' }: { locale: Locale; initialCount: number; className?: string }) {
  const t = getTranslator(locale)
  const count = useBagCount(initialCount)
  const label = t('nav.bagCount', { n: count })
  return (
    <Link href={`/${locale}/cart`} aria-label={label} title={label} className={`relative h-10 w-10 place-items-center hover:text-ink-soft ${className || 'grid'}`}>
      <BagIcon />
      {count > 0 && (
        <span
          aria-hidden
          className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[10px] font-semibold leading-none text-paper tabular-nums"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

/**
 * Phones: an app-style bar along the bottom — Sign in (or Account), the bag
 * in the middle, and Track order for anyone who ordered without an account.
 * Hidden from the small-tablet width up, where the same three sit in the
 * header.
 */
export function MobileBar({ locale, initialCount, signedIn }: { locale: Locale; initialCount: number; signedIn: boolean }) {
  const t = getTranslator(locale)
  const count = useBagCount(initialCount)
  const path = usePathname()
  const base = `/${locale}`
  const on = (prefix: string) => path.startsWith(prefix)
  const item = (active: boolean) =>
    `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? 'text-ink' : 'text-ink-soft'}`
  return (
    <nav
      aria-label={t('nav.quick')}
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <Link
        href={signedIn ? `${base}/account` : `${base}/sign-in`}
        className={item(on(`${base}/account`) || on(`${base}/sign-in`) || on(`${base}/register`))}
      >
        <UserIcon />
        {signedIn ? t('nav.account') : t('auth.signIn')}
      </Link>
      <Link href={`${base}/cart`} aria-label={t('nav.bagCount', { n: count })} className="flex h-16 flex-col items-center justify-center text-[11px] font-semibold text-ink">
        <span className="relative -mt-5 grid h-12 w-12 place-items-center rounded-full bg-ink text-paper shadow-lg ring-4 ring-paper">
          <BagIcon />
          {count > 0 && (
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-paper tabular-nums">
              {count > 99 ? '99+' : count}
            </span>
          )}
        </span>
        <span className="mt-1">{t('nav.bag')}</span>
      </Link>
      <Link href={`${base}/track`} className={item(on(`${base}/track`) || on(`${base}/order/`))}>
        <TrackIcon />
        {t('track.short')}
      </Link>
    </nav>
  )
}

export function BagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[22px] w-[22px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M5 8h14l-1 12.5H6L5 8z" strokeLinejoin="round" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" strokeLinecap="round" />
    </svg>
  )
}

export function UserIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[22px] w-[22px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20c.9-3.6 3.8-5.75 7.25-5.75S18.35 16.4 19.25 20" strokeLinecap="round" />
    </svg>
  )
}

export function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[22px] w-[22px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <circle cx="10.75" cy="10.75" r="6.25" />
      <path d="M15.5 15.5 20 20" strokeLinecap="round" />
    </svg>
  )
}

/** A parcel with a magnifier: "track order". */
export function TrackIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M20 8.5 12 4 4 8.5v7L12 20l2-1.1" strokeLinejoin="round" />
      <path d="M4 8.5 12 13l8-4.5M12 13v7" strokeLinejoin="round" />
      <circle cx="17.5" cy="16.5" r="2.5" />
      <path d="m19.3 18.3 1.9 1.9" strokeLinecap="round" />
    </svg>
  )
}
