'use client'

/* The My account column (tabs on a phone), with the current page marked. */

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Icon = 'overview' | 'orders' | 'details' | 'track' | 'help'

function Glyph({ name }: { name: Icon }) {
  const c = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className: 'h-[18px] w-[18px] shrink-0', 'aria-hidden': true }
  const p: Record<Icon, ReactNode> = {
    overview: <><rect x="3.5" y="3.5" width="7" height="9" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.5" /></>,
    orders: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
    details: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.9-3.6 3.6-5.5 7-5.5s6.1 1.9 7 5.5" /></>,
    track: <><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z" /><path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8v.1" /></>,
  }
  return <svg {...c}>{p[name]}</svg>
}

export function AccountNav({
  items,
  signOut,
}: {
  items: { href: string; label: string; icon: Icon; exact?: boolean }[]
  signOut: ReactNode
}) {
  const pathname = usePathname() ?? ''
  const on = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href))
  return (
    <nav aria-label="My account" className="lg:mt-4">
      <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:rounded-2xl lg:border lg:border-line lg:bg-paper lg:p-2">
        {items.map((item) => {
          const active = on(item.href, item.exact)
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors lg:rounded-xl lg:border-0 lg:px-3 lg:py-2.5 ${
                  active ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-ink-soft hover:border-ink hover:text-ink lg:hover:bg-paper-2'
                }`}
              >
                <Glyph name={item.icon} />
                {item.label}
              </Link>
            </li>
          )
        })}
        <li className="hidden px-3 pb-1 pt-3 lg:block">{signOut}</li>
      </ul>
    </nav>
  )
}
