/* ============================================================================
 * My account — laid out like a small CRM: a column on the left with every
 * section (Overview, My orders, My details, Track an order, Help, Sign out),
 * the page on the right. On a phone the sections become a row of tabs.
 * Signed out? Straight to sign-in, and back here afterwards.
 * ========================================================================== */

import { redirect } from 'next/navigation'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { AccountNav } from '@/components/account/AccountNav'
import { SignOutButton } from '@/components/auth/SignOutButton'

export default async function AccountLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`
  const user = await getCurrentUser()
  if (!user) redirect(`${base}/sign-in?next=${encodeURIComponent(`${base}/account`)}`)

  const name = `${user.firstName} ${user.lastName}`.trim() || user.email
  return (
    <div className="bg-paper-2/60">
      <div className="container-x grid gap-6 py-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 lg:py-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="hidden items-center gap-3 rounded-2xl border border-line bg-paper p-4 lg:flex">
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-base font-semibold text-paper">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
          </div>
          <AccountNav
            items={[
              { href: `${base}/account`, label: t('account.nav.overview'), icon: 'overview', exact: true },
              { href: `${base}/account/orders`, label: t('account.orders'), icon: 'orders' },
              { href: `${base}/account/details`, label: t('account.details'), icon: 'details' },
              { href: `${base}/account/help`, label: t('help.title'), icon: 'help' },
            ]}
            signOut={<SignOutButton locale={locale} />}
          />
        </aside>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  )
}
