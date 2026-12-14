'use client'

/* ============================================================================
 * "Get first access to new drops" — the sign-up form.
 *
 * An invitation, never a gate: nothing pops up, nothing blocks the page. The
 * consent box starts unticked and the button refuses without it — and so does
 * the server, which is the check that counts.
 *
 * After sending: "check your inbox" for a new address, "you're subscribed"
 * for a signed-in customer's own address, and "already subscribed" when the
 * address is already on the list.
 * ========================================================================== */

import Link from 'next/link'
import { useId, useState } from 'react'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'

type State = 'idle' | 'sending' | 'done' | 'subscribed'

export function NewsletterForm({
  locale,
  source,
  tone = 'light',
  initialEmail = '',
}: {
  locale: Locale
  source: 'homepage' | 'footer' | 'newsletter_page' | 'help'
  /** `dark` for use on an ink background. */
  tone?: 'light' | 'dark'
  /** A signed-in customer's address, filled in for them. */
  initialEmail?: string
}) {
  const t = getTranslator(locale)
  const id = useId()
  const [email, setEmail] = useState(initialEmail)
  const [firstName, setFirstName] = useState('')
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<State>('idle')
  const [error, setError] = useState<string | null>(null)

  const dark = tone === 'dark'
  const field = `w-full border px-4 py-3.5 text-sm outline-none transition-colors ${
    dark
      ? 'border-paper/30 bg-transparent text-paper placeholder:text-paper/50 focus:border-paper'
      : 'border-line bg-paper text-ink placeholder:text-muted focus:border-ink'
  }`

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(t('news.invalidEmail'))
    if (!consent) return setError(t('news.consentRequired'))

    setState('sending')
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), firstName: firstName.trim() || null, consent, locale, source, website }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; subscribed?: boolean }
      if (res.ok && data.ok) {
        setState(data.subscribed ? 'subscribed' : 'done')
        return
      }
      setState('idle')
      setError(
        data.error === 'ALREADY_SUBSCRIBED'
          ? t('news.alreadySubscribed')
          : data.error === 'RATE_LIMITED'
          ? t('news.tooMany')
          : data.error === 'CONSENT_REQUIRED'
            ? t('news.consentRequired')
            : data.error === 'INVALID_EMAIL'
              ? t('news.invalidEmail')
              : t('support.sendFailed'),
      )
    } catch {
      setState('idle')
      setError(t('support.sendFailed'))
    }
  }

  if (state === 'done' || state === 'subscribed') {
    return (
      <p role="status" className={`rounded-2xl border px-5 py-4 text-sm leading-relaxed ${dark ? 'border-paper/30' : 'border-line bg-paper'}`}>
        <span aria-hidden className="mr-2">✓</span>
        {state === 'subscribed' ? t('news.subscribedNow') : t('news.checkInbox', { email: email.trim() })}
      </p>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
        <label className="block">
          <span className="sr-only">{t('news.email')}</span>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('news.email')}
            aria-invalid={error === t('news.invalidEmail')}
            aria-describedby={error ? `${id}-error` : undefined}
            className={field}
          />
        </label>
        <label className="block">
          <span className="sr-only">{t('news.firstName')}</span>
          <input
            type="text"
            autoComplete="given-name"
            maxLength={80}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder={t('news.firstName')}
            className={field}
          />
        </label>
      </div>

      {/* Honeypot: hidden from people and from screen readers; bots fill it. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />

      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className={`mt-1 h-4 w-4 shrink-0 ${dark ? 'accent-[var(--color-paper)]' : 'accent-[var(--color-ink)]'}`}
        />
        <span className={dark ? 'text-paper/80' : 'text-ink-soft'}>
          {t('news.consent')}{' '}
          <Link href={`/${locale}/privacy`} className="underline underline-offset-2">
            {t('news.privacy')}
          </Link>
        </span>
      </label>

      {error && (
        <p id={`${id}-error`} role="alert" className={`text-sm ${dark ? 'text-paper' : 'text-sale'}`}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={state === 'sending'}
        className={`w-full px-8 py-3.5 label transition-opacity hover:opacity-90 disabled:opacity-50 sm:w-auto ${
          dark ? 'bg-paper text-ink' : 'bg-ink text-paper'
        }`}
      >
        {state === 'sending' ? t('news.sending') : t('news.submit')}
      </button>
    </form>
  )
}
