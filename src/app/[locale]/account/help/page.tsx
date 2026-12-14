/* My account → Help & contact: every way to reach the shop, right here —
   live chat first, then email, phone, the store, and common answers. */

import Link from 'next/link'
import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { OpenChatButton } from '@/components/OpenChatButton'
import { Icon, SocialIcons } from '@/components/SocialIcons'

export const metadata: Metadata = { title: 'Help & contact', robots: { index: false, follow: false } }

export default async function AccountHelp({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`
  const card = 'rounded-2xl border border-line bg-paper p-5'
  const tel = BRAND.contact.phone.replace(/\s+/g, '')

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t('help.title')}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{t('helpdesk.sub')}</p>

      <div className="rounded-2xl bg-ink p-6 text-paper sm:p-8">
        <p className="label text-paper/60">{t('helpdesk.fastest')}</p>
        <h2 className="mt-2 text-xl font-semibold">{t('helpdesk.chatTitle')}</h2>
        <p className="mt-1 max-w-md text-sm text-paper/75">{t('helpdesk.chatBody')}</p>
        <OpenChatButton
          label={t('helpdesk.chat')}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-paper px-5 py-3 text-sm font-semibold text-ink transition-transform hover:-translate-y-px"
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <a href={`mailto:${BRAND.contact.email}`} className={`${card} flex items-start gap-4 transition-colors hover:border-ink`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2"><Icon kind="email" /></span>
          <span className="min-w-0">
            <span className="block font-medium">{t('link.email')}</span>
            <span className="block break-all text-sm text-muted">{BRAND.contact.email}</span>
            <span className="block text-xs text-muted">{t('helpdesk.emailReply')}</span>
          </span>
        </a>
        <a href={`tel:${tel}`} className={`${card} flex items-start gap-4 transition-colors hover:border-ink`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2"><Icon kind="phone" /></span>
          <span>
            <span className="block font-medium">{t('link.call')}</span>
            <span className="block text-sm text-muted">{BRAND.contact.phone}</span>
            <span className="block text-xs text-muted">{BRAND.contact.openingHours}</span>
          </span>
        </a>
        <div className={`${card} flex items-start gap-4`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2"><Icon kind="pin" /></span>
          <span>
            <span className="block font-medium">{BRAND.contact.pickupName}</span>
            <span className="block text-sm text-muted">{BRAND.contact.addressLines.join(', ')}</span>
          </span>
        </div>
        <Link href={`${base}/contact`} className={`${card} flex items-start gap-4 transition-colors hover:border-ink`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2"><Icon kind="grid" /></span>
          <span>
            <span className="block font-medium">{t('helpdesk.faq')}</span>
            <span className="block text-sm text-muted">{t('helpdesk.faqBody')}</span>
          </span>
        </Link>
      </div>

      <div className={`${card} mt-4 flex flex-wrap items-center justify-between gap-3`}>
        <span className="text-sm text-muted">{t('helpdesk.social')}</span>
        <SocialIcons />
      </div>
    </>
  )
}
