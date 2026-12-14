/* ============================================================================
 * Root layout for the storefront. It lives under [locale] rather than at the
 * app root so that <html lang> is correct for the page being served — which
 * matters for screen readers, for Google, and for CSS `:lang()` rules.
 *
 * Next 16: `params` is a Promise and must be awaited.
 * ========================================================================== */

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BRAND, LOCALES, isLocale, type Locale } from '@/config/brand'
import { assertSchemaReady } from '@/db/ready'
import { getCategoryTree } from '@/lib/catalog'
import { getCartCount, getOrCreateCart } from '@/lib/cart'
import { getCurrentUser, readCartToken } from '@/lib/auth/session'
import { Footer, Header } from '@/components/Header'
import { SupportWidget } from '@/components/SupportWidget'

/* "ATELIER" is the wordmark; in a sentence it reads "Atelier". */
const serviceBrand = BRAND.name.charAt(0) + BRAND.name.slice(1).toLowerCase()
import '../globals.css'
import { MobileBar } from '@/components/HeaderIcons'

/* Every shop page reads the database (menu, bag, prices) at request time.
   Nothing is pre-rendered from the database during `next build`, so the
   build works without one — on Render the database lives on the persistent
   disk, which is only mounted when the site runs, not while it builds. */
export const dynamic = 'force-dynamic'

/* The three locale shells. */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const lang = isLocale(locale) ? locale : BRAND.market.defaultLocale

  return {
    title: {
      default: `${BRAND.name} — ${BRAND.tagline}`,
      template: `%s · ${BRAND.name}`,
    },
    description:
      'Heavyweight basics and considered fashion, stocked in Larnaca and delivered across Cyprus.',
    metadataBase: process.env.PUBLIC_SITE_URL
      ? new URL(process.env.PUBLIC_SITE_URL)
      : undefined,
    alternates: {
      canonical: `/${lang}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      type: 'website',
      siteName: BRAND.name,
      locale: lang === 'el' ? 'el_GR' : lang === 'ru' ? 'ru_RU' : 'en_GB',
    },
    robots: { index: true, follow: true },
  }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale: raw } = await params
  if (!isLocale(raw)) notFound()
  const locale = raw as Locale

  /* Fail with the two commands to run, rather than with a page of SQL, when
     the database is connected but has no tables yet. */
  await assertSchemaReady()

  /* These three reads happen once per page render, in parallel. */
  const [categories, user, cartToken] = await Promise.all([
    getCategoryTree(),
    getCurrentUser(),
    readCartToken(),
  ])

  /* Only count an existing cart — do not create one just to render a zero,
     or every crawler visit would leave a row behind. */
  let cartCount = 0
  if (user || cartToken) {
    const cartId = await getOrCreateCart({
      userId: user?.id ?? null,
      anonymousToken: cartToken,
    }).catch(() => null)
    if (cartId) cartCount = await getCartCount(cartId)
  }

  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col">
        {/* Skip link — the first thing a keyboard user needs. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:label focus:text-paper"
        >
          Skip to content
        </a>

        {/* "chrome": the shop's frame, hidden on full-screen pages like /link. */}
        <div className="chrome contents">
          <Header
            locale={locale}
            categories={categories}
            cartCount={cartCount}
            signedIn={Boolean(user)}
          />
        </div>

        <main id="main" className="flex-1">
          {children}
        </main>

        <div className="chrome contents">
          <Footer locale={locale} />
          {/* Room below the footer on a phone for the bottom bar and the
              Customer Service button above it. */}
          <div aria-hidden className="h-36 sm:hidden" />
          <MobileBar locale={locale} initialCount={cartCount} signedIn={Boolean(user)} />

          <SupportWidget locale={locale} brand={serviceBrand} />
        </div>
      </body>
    </html>
  )
}
