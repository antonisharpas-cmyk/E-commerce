'use client'

/* My Account → change email.
 *
 * New address + current password → a code goes to the new address (saved as
 * "waiting for confirmation"; the current email keeps working) → the code →
 * the email is replaced. Same rules as sign-up: 15 min, 5 tries, 30 s. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { Field } from '@/components/auth/Field'
import { PasswordField } from '@/components/auth/PasswordField'
import { CodeStep, errorText, type CodeResult } from '@/components/auth/CodeStep'
import { button } from '@/components/ui'

type Answer = {
  status?: string
  error?: string
  fields?: Record<string, string>
  retryAfter?: number
  c?: string
  sig?: string
  email?: string
  ttlSeconds?: number
  resendAfter?: number
  devCode?: string
}

/* Read in event handlers only (the lint rule cannot tell them from render). */
const clock = () => Date.now()

async function call(url: string, method: string, body?: unknown): Promise<Answer> {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return ((await res.json().catch(() => ({}))) as Answer) ?? {}
  } catch {
    return { error: 'generic' }
  }
}

export function ChangeEmail({
  locale,
  pendingEmail,
  inline = false,
  currentEmail = '',
}: {
  locale: Locale
  pendingEmail: string | null
  /** In the My details card: "[Edit] current@email" instead of a link. */
  inline?: boolean
  currentEmail?: string
}) {
  const t = getTranslator(locale)
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<(Answer & { sentAt: number }) | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function start(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setFields({})
    setBusy(true)
    const data = await call('/api/account/email', 'POST', { email, password })
    setBusy(false)
    if (data.status === 'code_sent') {
      setSent({ ...data, sentAt: clock() })
      setPassword('')
      router.refresh()
      return
    }
    if (data.fields) setFields(data.fields)
    else setError(errorText(t, data.error))
  }

  async function cancel() {
    setBusy(true)
    await call('/api/account/email', 'DELETE')
    setBusy(false)
    setSent(null)
    setOpen(false)
    router.refresh()
  }

  if (done) {
    return <p className={`${inline ? '' : 'py-4'} text-sm`}>✓ {t('acct.emailChanged', { email: done })}</p>
  }

  if (sent?.c && sent.sig) {
    const confirm = async (code: string): Promise<CodeResult> => {
      const data = await call('/api/account/email/verify', 'POST', { c: sent.c, sig: sent.sig, code })
      if (data.status === 'email_changed') {
        setDone(data.email ?? '')
        setSent(null)
        router.refresh()
        return
      }
      return { error: data.error }
    }
    const resend = async (): Promise<CodeResult> => {
      const data = await call('/api/account/email/resend', 'POST', { c: sent.c, sig: sent.sig })
      if (data.status === 'code_sent') {
        setSent({ ...data, sentAt: clock() })
        return
      }
      return { error: data.error, retryAfter: data.retryAfter }
    }
    return (
      <div className={inline ? 'w-full' : 'py-5'}>
        <CodeStep
          compact
          locale={locale}
          title={t('auth.verifyTitle')}
          body={`${t('auth.verifyBody', { email: sent.email ?? '' })}. ${t('acct.pendingNote')}`}
          sentAt={sent.sentAt}
          ttlSeconds={sent.ttlSeconds ?? 900}
          resendAfter={sent.resendAfter ?? 30}
          devCode={sent.devCode}
          onConfirm={confirm}
          onResend={resend}
        >
          <button type="button" onClick={cancel} disabled={busy} className="text-muted underline hover:text-ink">
            {t('acct.cancelChange')}
          </button>
        </CodeStep>
      </div>
    )
  }

  return (
    <div className={`${inline ? 'w-full' : 'py-4'} text-sm`}>
      {pendingEmail && (
        <div className="mb-3 text-muted">
          <p>{t('acct.pending', { email: pendingEmail })}</p>
          <button type="button" onClick={cancel} disabled={busy} className="mt-1 underline hover:text-ink">
            {t('acct.cancelChange')}
          </button>
        </div>
      )}
      {!open ? (
        inline ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={`${t('details.edit')}: ${t('auth.email')}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h4L19 9l-4-4L4 16z" />
                <path d="m13.5 6.5 4 4" />
              </svg>
              {t('details.edit')}
            </button>
            <span className="min-w-0 break-all font-medium">{currentEmail}</span>
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="underline hover:no-underline">
            {t('acct.changeEmail')}
          </button>
        )
      ) : (
        <form onSubmit={start} className="mt-2 space-y-4" noValidate>
          {error && (
            <p role="alert" className="text-sale">
              {error}
            </p>
          )}
          <Field
            label={t('acct.newEmail')}
            name="newEmail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fields.email ? (fields.email === 'email_taken' ? t('acct.emailTaken') : errorText(t, fields.email)) : null}
          />
          <PasswordField
            label={t('acct.currentPassword')}
            name="currentPassword"
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fields.password ? errorText(t, fields.password) : null}
          />
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={button.primary}>
              {busy ? '…' : t('acct.sendCode')}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={button.quiet}>
              {t('reg.cancel')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
