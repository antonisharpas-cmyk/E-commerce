/* ============================================================================
 * /link — the "link in bio" page for Instagram, Facebook and QR codes.
 *
 * Full screen, on the hero photograph: the brand, one line about the shop,
 * and big tap targets — website, new in, the social profiles, call, email —
 * then the address, a language switch and the credit. Everything comes from
 * config/brand.ts, so changing a phone number there changes it here.
 * ========================================================================== */

import Link from 'next/link'
import type { Metadata } from 'next'
import { BRAND, isLocale, LOCALES, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { Credit, Icon, SOCIALS } from '@/components/SocialIcons'

const CODE: Record<Locale, string> = { en: 'EN', el: 'ΕΛ', ru: 'RU' }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = getTranslator(isLocale(locale) ? locale : 'en')
  return { title: `${BRAND.name} · Links`, description: t('link.tagline') }
}

export default async function LinkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : 'en') as Locale
  const t = getTranslator(locale)
  const site = BRAND.website || `/${locale}`

  const pill =
    'flex w-full items-center justify-center gap-2.5 rounded-full border px-4 py-4 text-[12px] font-semibold uppercase tracking-[0.1em] transition-all duration-200 hover:-translate-y-0.5 sm:gap-3 sm:px-6 sm:text-[13px] sm:tracking-[0.18em]'
  const ghost = `${pill} border-white/25 bg-white/[0.04] text-white backdrop-blur-sm hover:border-white/60 hover:bg-white/10`
  const solid = `${pill} border-white bg-white text-ink shadow-[0_10px_30px_rgba(0,0,0,0.35)] hover:bg-white/90`

  const links: { label: string; href: string; icon: Parameters<typeof Icon>[0]['kind']; external?: boolean; primary?: boolean }[] = [
    { label: t('link.website'), href: site, icon: 'home', external: Boolean(BRAND.website) },
    { label: t('link.shop'), href: `/${locale}/new`, icon: 'grid' },
    ...SOCIALS.map(([kind, label, url]) => ({ label, href: url, icon: kind, external: true })),
    { label: t('link.call'), href: `tel:${BRAND.contact.phone.replace(/\s+/g, '')}`, icon: 'phone', primary: true },
    { label: t('link.email'), href: `mailto:${BRAND.contact.email}`, icon: 'email' },
    { label: t('link.track'), href: `/${locale}/track`, icon: 'bag' },
  ]

  return (
    <div data-bare className="relative min-h-[100svh] overflow-hidden bg-[#141312] text-white">
      {/* The hero photograph, darkened so white text always reads. */}
      <div aria-hidden className="absolute inset-0 bg-[url('/hero/hero-mobile.jpg')] bg-cover bg-center sm:bg-[url('/hero/hero.jpg')]" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-black/80" />

      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[34rem] flex-col items-center px-5 pb-8 pt-14 text-center sm:pt-20">
        <p className="text-[2rem] font-semibold tracking-[0.32em] sm:text-[2.4rem]">{BRAND.name}</p>
        <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.32em] text-white/60">{t('link.kicker')}</p>
        <p className="mt-4 max-w-sm font-serif text-xl italic leading-snug text-white/90 sm:text-2xl">{t('link.tagline')}</p>

        <nav aria-label={BRAND.name} className="mt-10 w-full space-y-3.5">
          {links.map((l) =>
            l.external || l.href.startsWith('tel:') || l.href.startsWith('mailto:') ? (
              <a
                key={l.label}
                href={l.href}
                {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className={l.primary ? solid : ghost}
              >
                <Icon kind={l.icon} />
                {l.label}
              </a>
            ) : (
              <Link key={l.label} href={l.href} className={l.primary ? solid : ghost}>
                <Icon kind={l.icon} />
                {l.label}
              </Link>
            ),
          )}
        </nav>

        <div className="mt-12 flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-white/60">
          <Icon kind="pin" className="h-5 w-5 text-white/70" />
          <p>{BRAND.contact.addressLines.join(', ')}</p>
        </div>

        <div className="mt-8 flex items-center gap-1 rounded-full border border-white/20 bg-white/5 p-1 backdrop-blur-sm" role="group" aria-label={t('nav.language')}>
          <svg aria-hidden viewBox="0 0 24 24" className="mx-2 h-4 w-4 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
          </svg>
          {LOCALES.map((code) => (
            <Link
              key={code}
              href={`/${code}/link`}
              hrefLang={code}
              aria-current={code === locale ? 'true' : undefined}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wider transition-colors ${
                code === locale ? 'bg-white text-ink' : 'text-white/70 hover:text-white'
              }`}
            >
              {CODE[code]}
            </Link>
          ))}
        </div>

        <Credit label={t('footer.credit')} className="mt-auto pt-10 text-xs text-white/50" />
      </div>
    </div>
  )
}
