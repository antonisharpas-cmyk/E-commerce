'use client'

import { useState } from 'react'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { button } from '@/components/ui'

export function TestPayButtons({ locale, orderId, sig }: { locale: Locale; orderId: string; sig: string }) {
  const t = getTranslator(locale)
  const [busy, setBusy] = useState(false)
  const go = async (outcome: 'pay' | 'cancel') => {
    setBusy(true)
    const res = await fetch('/api/checkout/test-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ o: orderId, s: sig, outcome }),
    })
    const data = (await res.json().catch(() => ({}))) as { url?: string }
    if (data.url) window.location.assign(data.url)
    else setBusy(false)
  }
  return (
    <div className="mt-8 space-y-3">
      <button type="button" disabled={busy} onClick={() => void go('pay')} className={`${button.primary} w-full`}>
        {t('checkout.testPay')}
      </button>
      <button type="button" disabled={busy} onClick={() => void go('cancel')} className={`${button.quiet} w-full`}>
        {t('checkout.testCancel')}
      </button>
    </div>
  )
}
