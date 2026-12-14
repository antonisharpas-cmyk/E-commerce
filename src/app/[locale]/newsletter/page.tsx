/* The sign-up on its own page — where the header's "Get new arrivals first"
   goes, and a link to share. */

import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import Link from 'next/link'
import { NewsletterForm } from '@/components/NewsletterForm'
import { getCurrentUser } from '@/lib/auth/session'
import { subscriptionStatus } from '@/lib/newsletter'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  return { title: getTranslator(locale)('news.eyebrow') }
}

export default async function NewsletterPage({ params }: Props) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  /* Signed in and already receiving offers: nothing to sign up for. */
  const user = await getCurrentUser()
  const status = user ? await subscriptionStatus(user.email) : null
  return (
    <div className="container-x py-16 md:py-24">
      <div className="mx-auto max-w-xl">
        <p className="label text-muted">{t('news.eyebrow')}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{t('news.title')}</h1>
        <p className="mt-4 text-ink-soft">{t('news.pageSub')}</p>
        <p className="mt-2 text-sm text-muted">{t('news.body')}</p>
        <div className="mt-8">
          {status === 'SUBSCRIBED' ? (
            <div role="status" className="rounded-2xl border border-line bg-paper px-5 py-5 text-sm leading-relaxed">
              <p className="font-medium">
                <span aria-hidden className="mr-2">✓</span>
                {t('news.youAreSubscribed', { email: user!.email })}
              </p>
              <p className="mt-1 text-muted">
                {t('news.manageInAccount')}{' '}
                <Link href={`/${locale}/account/details#preferences`} className="text-ink underline">
                  {t('account.details')}
                </Link>
              </p>
            </div>
          ) : (
            <NewsletterForm locale={locale} source="newsletter_page" initialEmail={user?.email ?? ''} />
          )}
        </div>
      </div>
    </div>
  )
}
