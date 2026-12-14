/* My account → My details: personal details, delivery address for quick
   checkout, and how we may contact you — all edited in place. */

import type { Metadata } from 'next'
import { eq } from 'drizzle-orm'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { db } from '@/db'
import { users } from '@/db/schema'
import { getAddress, getPreferences } from '@/lib/account-settings'
import { DetailsEditor } from '@/components/account/DetailsEditor'

export const metadata: Metadata = { title: 'My details', robots: { index: false, follow: false } }

export default async function AccountDetails({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const user = (await getCurrentUser())!
  const [[me], address, prefs] = await Promise.all([
    db.select({ pendingEmail: users.pendingEmail, locale: users.locale }).from(users).where(eq(users.id, user.id)).limit(1),
    getAddress(user.id),
    getPreferences(user),
  ])

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t('account.details')}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{t('account.detailsSub')}</p>
      <DetailsEditor
        locale={locale}
        user={{
          fullName: `${user.firstName} ${user.lastName}`.trim(),
          email: user.email,
          phone: user.phone,
          language: (isLocale(me?.locale ?? '') ? me!.locale : 'en') as Locale,
        }}
        pendingEmail={me?.pendingEmail ?? null}
        address={address ? { line1: address.line1, line2: address.line2, city: address.city, postalCode: address.postalCode } : null}
        prefs={prefs}
      />
    </>
  )
}
