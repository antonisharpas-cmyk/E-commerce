'use client'

/* The admin as a CRM: a fixed column on the left with every section, grouped,
 * the current one highlighted, and the signed-in person at the bottom. On a
 * phone the column slides in from the left behind a menu button. */

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type IconName = 'overview' | 'orders' | 'customers' | 'products' | 'stock' | 'home' | 'chat' | 'mail' | 'settings' | 'shop'

const GROUPS: { title?: string; items: { href: string; label: string; icon: IconName }[] }[] = [
  { items: [{ href: '/admin', label: 'Overview', icon: 'overview' }] },
  {
    title: 'Sales',
    items: [
      { href: '/admin/orders', label: 'Orders', icon: 'orders' },
      { href: '/admin/customers', label: 'Customers', icon: 'customers' },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { href: '/admin/products', label: 'Products', icon: 'products' },
      { href: '/admin/stock', label: 'Stock', icon: 'stock' },
      { href: '/admin/homepage', label: 'Homepage', icon: 'home' },
    ],
  },
  {
    title: 'Engage',
    items: [
      { href: '/admin/support', label: 'Customer service', icon: 'chat' },
      { href: '/admin/emails', label: 'Marketing & Emails', icon: 'mail' },
    ],
  },
  { title: 'Shop', items: [{ href: '/admin/settings', label: 'Settings', icon: 'settings' }] },
]

function NavIcon({ name }: { name: IconName }) {
  const c = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className: 'h-[18px] w-[18px] shrink-0', 'aria-hidden': true }
  const paths: Record<IconName, ReactNode> = {
    overview: <><rect x="3.5" y="3.5" width="7" height="9" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.5" /></>,
    orders: <><path d="M6 3.5h12l1 17H5z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    customers: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.6M18 14.8c1.8.7 3 2.3 3.5 5.2" /></>,
    products: <><path d="M4 7.5 12 3.5l8 4v9l-8 4-8-4z" /><path d="m4 7.5 8 4 8-4M12 11.5v9" /></>,
    stock: <><rect x="3.5" y="12" width="7" height="8" rx="1" /><rect x="13.5" y="12" width="7" height="8" rx="1" /><rect x="8.5" y="4" width="7" height="8" rx="1" /></>,
    home: <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
    chat: <path d="M4 5.5h16v10H9l-4 3.5v-3.5H4z" />,
    mail: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></>,
    shop: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  }
  return <svg {...c}>{paths[name]}</svg>
}

export function AdminShell({
  brand,
  user,
  unread,
  signOut,
  children,
}: {
  brand: string
  user: { name: string; role: string }
  unread: number
  signOut: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname() ?? '/admin'
  const [open, setOpen] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)
  /* Close the phone drawer after navigating. */
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [open])

  const active = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  const column = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <Link href="/admin" className="text-[17px] font-semibold tracking-[0.2em]">
          {brand}
        </Link>
        <span className="label rounded-full bg-ink px-2.5 py-1 text-[10px] text-paper">Admin</span>
      </div>

      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
        {GROUPS.map((g, i) => (
          <div key={i} className={i ? 'mt-5' : ''}>
            {g.title && <p className="label mb-1.5 px-3 text-[10px] text-muted">{g.title}</p>}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const on = active(item.href)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={on ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                        on ? 'bg-ink text-paper shadow-[0_6px_14px_-6px_rgba(17,17,17,0.5)]' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
                      }`}
                    >
                      <NavIcon name={item.icon} />
                      <span className="flex-1">{item.label}</span>
                      {item.href === '/admin/support' && unread > 0 && (
                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${on ? 'bg-paper text-ink' : 'bg-sale text-paper'}`} aria-label={`${unread} waiting`}>
                          {unread}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <Link href="/en" className="mb-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-paper-2 hover:text-ink">
          <NavIcon name="shop" />
          View shop
        </Link>
        <div className="flex items-center gap-3 rounded-xl bg-paper-2 px-3 py-3">
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-paper">
            {user.name.trim().charAt(0).toUpperCase() || 'A'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="label block text-[10px] text-muted">{user.role}</span>
          </span>
        </div>
        <div className="mt-3 px-1 text-sm">{signOut}</div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-paper-2">
      {/* Desktop: fixed column. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-paper lg:block">{column}</aside>

      {/* Phone / tablet: top bar + drawer. */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/admin" className="font-semibold tracking-[0.2em]">
          {brand}
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the admin menu"
          aria-expanded={open}
          className="grid h-10 w-10 place-items-center rounded-xl border border-line"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          {unread > 0 && <span className="sr-only">{unread} conversations waiting</span>}
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close the menu" onClick={() => setOpen(false)} className="absolute inset-0 rounded-none bg-ink/40" />
          <div className="absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] bg-paper shadow-2xl">{column}</div>
        </div>
      )}

      <main className="px-4 py-8 sm:px-6 lg:ml-64 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-[90rem]">{children}</div>
      </main>
    </div>
  )
}
