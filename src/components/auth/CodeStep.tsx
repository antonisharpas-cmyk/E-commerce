'use client'

/* The "enter the 6 digit code" step — sign-up, sign-in confirmation and the
 * My Account email change all use it.
 *
 *   · ONE input: numeric keyboard on phones, autocomplete="one-time-code" so
 *     iOS / Android offer the code from Mail, and a pasted "123 456" or
 *     "Code: 123-456" is cleaned down to its six digits
 *   · Confirm, and "Send a new code" (available again after 30 s)
 *   · a countdown to the code's expiry
 *   · anything extra (e.g. "Wrong email? Change it") goes in `children`
 *
 * The parent does the talking to the server; this only reports back. */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '@/config/brand'
import { getTranslator, type MessageKey } from '@/i18n/messages'
import { button } from '@/components/ui'
import { FormError } from './Field'

export type CodeResult = { error?: string; retryAfter?: number } | void

/** A server error code → words. Unknown codes read as the generic message. */
export function errorText(t: ReturnType<typeof getTranslator>, code: string | undefined | null) {
  if (!code) return ''
  const key = `reg.err.${code}` as MessageKey
  const text = t(key)
  return text === key ? t('reg.err.generic') : text
}

const clock = () => Date.now()

export function CodeStep({
  locale,
  title,
  body,
  sentAt,
  ttlSeconds,
  resendAfter,
  devCode,
  onConfirm,
  onResend,
  children,
  compact,
}: {
  locale: Locale
  title: string
  body: string
  /** When the current code went out (changes on every new code). */
  sentAt: number
  ttlSeconds: number
  resendAfter: number
  devCode?: string
  onConfirm: (code: string) => Promise<CodeResult>
  onResend: () => Promise<CodeResult>
  children?: ReactNode
  /** Inside another page (My Account): a smaller heading, no outer width. */
  compact?: boolean
}) {
  const t = getTranslator(locale)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(sentAt)
  const [waitUntil, setWaitUntil] = useState(sentAt + resendAfter * 1000)
  const [lastSent, setLastSent] = useState(sentAt)
  const input = useRef<HTMLInputElement>(null)

  /* A new code arrived (resend, or a changed email): fresh start. */
  if (lastSent !== sentAt) {
    setLastSent(sentAt)
    setCode('')
    setError(null)
    setWaitUntil(sentAt + resendAfter * 1000)
    setNow(sentAt)
  }

  useEffect(() => {
    const id = setInterval(() => setNow(clock()), 1000)
    return () => clearInterval(id)
  }, [])

  const left = Math.max(0, Math.ceil((sentAt + ttlSeconds * 1000 - now) / 1000))
  const expired = left === 0
  const resendIn = Math.max(0, Math.ceil((waitUntil - now) / 1000))
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`

  async function confirm(value = code) {
    if (busy) return
    if (value.length !== 6) {
      setError(t('auth.enterCode'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await onConfirm(value)
      if (res?.error) {
        setError(errorText(t, res.error))
        setCode('')
        input.current?.focus()
      }
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setError(null)
    try {
      const res = await onResend()
      if (res?.error) {
        setError(errorText(t, res.error))
        if (res.retryAfter) setWaitUntil(clock() + res.retryAfter * 1000)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={compact ? '' : 'mx-auto w-full max-w-md'}>
      {compact ? (
        <h3 className="font-medium">{title}</h3>
      ) : (
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      )}
      <p className="mt-2 text-sm text-muted">{body}</p>

      <form
        className={`${compact ? 'mt-5' : 'mt-8'} space-y-5`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void confirm()
        }}
      >
        <FormError>{error}</FormError>

        <div>
          <label htmlFor="otp" className="label block text-muted">
            {t('reg.codeLabel')}
          </label>
          <input
            ref={input}
            id="otp"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            autoFocus
            value={code}
            disabled={busy}
            onChange={(e) => {
              /* Keep only the digits: a pasted "123 456" or "Code: 123-456" works. */
              const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(digits)
              if (error) setError(null)
              if (digits.length === 6 && code.length < 5 && !expired) void confirm(digits)
            }}
            aria-invalid={error ? true : undefined}
            className={`mt-2 w-full border px-4 py-3.5 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-ink ${
              error ? 'border-sale' : 'border-line'
            }`}
            placeholder="••••••"
          />
        </div>

        <p aria-live="polite" className={`text-sm ${expired ? 'text-sale' : 'text-muted'}`}>
          {expired ? t('auth.codeExpired') : t('auth.codeExpiresIn', { time: mmss })}
        </p>

        {devCode && (
          <p className="rounded-2xl border border-dashed border-line px-3 py-2 text-xs text-muted">
            {t('reg.devCode', { code: devCode })}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={busy || code.length !== 6 || expired} className={`${button.primary} flex-1`}>
            {busy ? '…' : t('auth.verify')}
          </button>
          <button type="button" onClick={resend} disabled={busy || resendIn > 0} className={`${button.secondary} flex-1`}>
            {resendIn > 0 ? t('auth.resendIn', { seconds: resendIn }) : t('auth.resend')}
          </button>
        </div>
      </form>

      {children && <div className="mt-6 text-sm">{children}</div>}
    </div>
  )
}
