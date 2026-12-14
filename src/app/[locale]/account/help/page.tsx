/* My account → Help & contact: every way to reach the shop, right here.
   Live chat first, then email, phone, the store, and the answers people
   need most (delivery, returns, FAQ), which open in place: the customer
   never leaves the account. */

import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { OpenChatButton } from '@/components/OpenChatButton'
import { Icon, SocialIcons } from '@/components/SocialIcons'
import { getSettings } from '@/lib/settings'
import { formatMoney } from '@/lib/pricing'

export const metadata: Metadata = { title: 'Help & contact', robots: { index: false, follow: false } }

export default async function AccountHelp({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const card = 'rounded-2xl border border-line bg-paper p-5'
  const s = await getSettings([
    'reservation_ttl_seconds',
    'free_delivery_threshold_cents',
    'estimated_delivery_min_days',
    'estimated_delivery_max_days',
  ])
  const threshold = formatMoney(s.free_delivery_threshold_cents, locale)
  /* The same answers as the Help page, every number from Settings. */
  const answers: [string, string][] = [
    [t('footer.delivery'), `${t('pdp.deliveryBody', { threshold })} ${t('help.a3', { min: s.estimated_delivery_min_days, max: s.estimated_delivery_max_days, threshold })}`],
    [t('footer.returns'), t('help.returnsBody')],
    [t('help.q2'), t('help.a2', { store: BRAND.contact.pickupName, hours: BRAND.contact.openingHours })],
    [t('help.q1'), t('help.a1', { minutes: Math.round(s.reservation_ttl_seconds / 60) })],
    [t('help.q4'), t('help.a4')],
    [t('help.q5'), t('help.a5')],
  ]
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
      </div>

      {/* Delivery, returns & FAQ: opens right here, no new page. */}
      <details className="group mt-4 rounded-2xl border border-line bg-paper transition-colors open:border-ink">
        <summary className="flex cursor-pointer list-none items-start gap-4 p-5 [&::-webkit-details-marker]:hidden">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2"><Icon kind="grid" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t('helpdesk.faq')}</span>
            <span className="block text-sm text-muted">{t('helpdesk.faqBody')}</span>
          </span>
          <span
            aria-hidden
            className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line transition-transform duration-200 group-open:rotate-180"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </summary>
        <div className="divide-y divide-[var(--color-line)] border-t border-line px-5">
          {answers.map(([q, a]) => (
            <details key={q} className="group/qa py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-lg leading-none text-muted transition-transform group-open/qa:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </details>

      <div className={`${card} mt-4 flex flex-wrap items-center justify-between gap-3`}>
        <span className="text-sm text-muted">{t('helpdesk.social')}</span>
        <SocialIcons />
      </div>
    </>
  )
}
