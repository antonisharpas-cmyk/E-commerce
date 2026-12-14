'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { button } from '@/components/ui'

export function TrackForm({ locale }: { locale: Locale }) {
  const t = getTranslator(locale)
  const [number, setNumber] = useState('')
  const [contact, setContact] = useState('')
  const [fe, setFe] = useState<{ number?: string; contact?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const x: typeof fe = {}
    if (number.trim().length < 3) x.number = t('track.numberRequired')
    if (contact.trim().length < 3) x.contact = t('track.contactRequired')
    setFe(x)
    setError(null)
    if (x.number || x.contact) return
    setBusy(true)
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number, contact, locale }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string }
      if (data.ok && data.url) return window.location.assign(data.url)
      setError(data.error === 'RATE_LIMITED' ? t('track.tooMany') : t('track.notFound'))
    } catch {
      setError(t('err.network'))
    }
    setBusy(false)
  }

  const input = (bad?: string) => `mt-2 w-full border px-3.5 py-3 text-[15px] outline-none focus:border-ink ${bad ? 'border-sale' : 'border-line'}`
  return (
    <div className="container-x flex justify-center py-14">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight">{t('track.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('track.intro')}</p>
        <form onSubmit={submit} noValidate className="mt-8 space-y-5">
          <div>
            <label htmlFor="tr-number" className="label block text-muted">{t('track.number')}</label>
            <input id="tr-number" value={number} onChange={(e) => setNumber(e.target.value)} className={`${input(fe.number)} uppercase`} placeholder="SF-7K2M9QX4" aria-invalid={fe.number ? true : undefined} />
            {fe.number && <p role="alert" className="mt-1.5 text-xs text-sale">{fe.number}</p>}
          </div>
          <div>
            <label htmlFor="tr-contact" className="label block text-muted">{t('track.contact')}</label>
            <input id="tr-contact" value={contact} onChange={(e) => setContact(e.target.value)} className={input(fe.contact)} autoComplete="email" aria-invalid={fe.contact ? true : undefined} />
            {fe.contact && <p role="alert" className="mt-1.5 text-xs text-sale">{fe.contact}</p>}
          </div>
          {error && <p role="alert" className="rounded-2xl border border-sale/40 bg-sale/5 px-3 py-2 text-sm text-sale">{error}</p>}
          <button type="submit" disabled={busy} className={`${button.primary} w-full`}>{busy ? '…' : t('track.find')}</button>
        </form>
        <p className="mt-6 text-sm text-muted">
          {t('track.haveAccount')}{' '}
          <Link href={`/${locale}/account`} className="text-ink underline">{t('nav.account')}</Link>
        </p>
      </div>
    </div>
  )
}
