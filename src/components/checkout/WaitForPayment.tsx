'use client'

/* Shown while Stripe has not confirmed yet: re-checks every few seconds. */

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'

export function WaitForPayment({ locale }: { locale: Locale }) {
  const t = getTranslator(locale)
  const router = useRouter()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (tries > 20) return
    const id = setTimeout(() => {
      setTries((n) => n + 1)
      router.refresh()
    }, 3000)
    return () => clearTimeout(id)
  }, [tries, router])
  return (
    <div role="status">
      <p className="label text-muted">{t('order.pendingLabel')}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{t('order.pendingTitle')}</h1>
      <p className="mt-2 text-sm text-muted">{tries > 20 ? t('order.pendingLong') : t('order.pendingBody')}</p>
    </div>
  )
}
