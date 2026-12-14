/* Track an order without an account: order number + the email or mobile it
   was placed with. Signed-in customers see their orders in My account. */

import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { TrackForm } from '@/components/checkout/TrackForm'

export const metadata: Metadata = { title: 'Track your order' }

export default async function TrackPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  return <TrackForm locale={locale} />
}
