/* Create an account. `?next=` brings the customer back (e.g. to checkout)
   once the email is confirmed. */

import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getCurrentUser } from '@/lib/auth/session'
import { issueFormToken } from '@/lib/auth/form-token'
import { safeNext } from '@/lib/auth/register-form'
import { RegisterForm } from '@/components/auth/RegisterForm'

export const metadata: Metadata = {
  title: 'Create an account',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ next?: string }>
}) {
  const { locale: raw } = await params
  const { next } = await searchParams
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale

  const user = await getCurrentUser()
  if (user) redirect(safeNext(next) ?? `/${locale}/account`)

  /* The signed "form opened at" stamp — fresh on every visit. */
  return <RegisterForm locale={locale} formToken={issueFormToken()} next={safeNext(next) ?? undefined} />
}
