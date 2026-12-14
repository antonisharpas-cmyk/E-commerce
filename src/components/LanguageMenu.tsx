'use client'

/* The language menu in the header: a globe, the current language's code and
 * a small arrow; it opens a list of the three languages by their own names
 * with their codes on the right, the current one marked. Choosing one keeps
 * the customer on the same page (and its filters) in the other language.
 *
 * Same on every screen size — on phones it sits just left of the menu
 * button rather than inside the menu. */

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { LOCALES, LOCALE_LABELS, type Locale } from '@/config/brand'

const CODE: Record<Locale, string> = { en: 'EN', el: 'ΕΛ', ru: 'RU' }

export function LanguageMenu({ locale, label }: { locale: Locale; label: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const pathname = usePathname() ?? `/${locale}`
  const search = useSearchParams()

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  /* /en/women/leggings?size=M → /el/women/leggings?size=M */
  const hrefFor = (code: Locale) => {
    const parts = pathname.split('/')
    if ((LOCALES as readonly string[]).includes(parts[1])) parts[1] = code
    else parts.splice(1, 0, code)
    const qs = search?.toString()
    return `${parts.join('/') || `/${code}`}${qs ? `?${qs}` : ''}`
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${LOCALE_LABELS[locale]}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-1.5 px-2 text-[13px] font-semibold hover:text-ink-soft"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
        </svg>
        <span>{CODE[locale]}</span>
        <svg
          aria-hidden
          viewBox="0 0 12 12"
          className={`h-2.5 w-2.5 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>

      {open && (
        <ul
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-50 mt-2 w-52 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-paper py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
        >
          {LOCALES.map((code) => {
            const current = code === locale
            return (
              <li key={code} role="none">
                <Link
                  role="menuitem"
                  href={hrefFor(code)}
                  hrefLang={code}
                  lang={code}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between gap-4 px-4 py-3 text-[15px] transition-colors hover:bg-paper-2 ${
                    current ? 'font-semibold text-ink' : 'text-ink-soft'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {current && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink" />}
                    {LOCALE_LABELS[code]}
                  </span>
                  <span className="text-xs font-semibold tracking-wide text-muted">{CODE[code]}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
