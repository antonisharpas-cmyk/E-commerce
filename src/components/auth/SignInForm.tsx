'use client'

/* Sign-in form.
 *
 * The server decides everything; this only collects two fields and shows what
 * came back. Note there is no "we don't know that email" message — the server
 * deliberately gives one answer for a wrong address and a wrong password, and
 * the UI must not undo that by being more helpful. */

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { safeNext } from '@/lib/auth/register-form'
import { AuthCard, Field, FormError } from './Field'
import { PasswordField } from './PasswordField'
import { CodeStep, type CodeResult } from './CodeStep'
import { button } from '@/components/ui'

type CodeAnswer = {
  ok?: boolean
  status?: string
  error?: string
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

async function post(url: string, body: unknown): Promise<CodeAnswer> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return ((await res.json().catch(() => ({}))) as CodeAnswer) ?? {}
  } catch {
    return { error: 'generic' }
  }
}

export function SignInForm({ locale, next }: { locale: Locale; next?: string }) {
  const t = getTranslator(locale)
  const router = useRouter()
  const base = `/${locale}`

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /* Staff changed this account's email: a code to it before getting in. */
  const [confirm, setConfirm] = useState<(CodeAnswer & { sentAt: number }) | null>(null)
  const goTo = safeNext(next) ?? `${base}/account`

  function done() {
    /* refresh() so the header picks up the session on the next render. */
    router.push(goTo)
    router.refresh()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = (await res.json()) as CodeAnswer & { message?: string }

      if (data.status === 'code_sent') {
        setConfirm({ ...data, sentAt: clock() })
        setBusy(false)
        return
      }

      if (!res.ok || !data.ok) {
        setError(data.message ?? t('err.generic'))
        setBusy(false)
        return
      }

      done()
    } catch {
      setError(t('err.network'))
      setBusy(false)
    }
  }

  if (confirm?.c && confirm.sig) {
    const verify = async (code: string): Promise<CodeResult> => {
      const data = await post('/api/auth/login/verify', { c: confirm.c, sig: confirm.sig, code })
      if (data.ok) return done()
      return { error: data.error }
    }
    const resend = async (): Promise<CodeResult> => {
      const data = await post('/api/auth/login/resend', { c: confirm.c, sig: confirm.sig })
      if (data.status === 'code_sent') {
        setConfirm({ ...data, sentAt: clock() })
        return
      }
      return { error: data.error, retryAfter: data.retryAfter }
    }
    return (
      <div className="container-x py-14">
        <CodeStep
          locale={locale}
          title={t('login.confirmTitle')}
          body={t('login.confirmBody', { email: confirm.email ?? '' })}
          sentAt={confirm.sentAt}
          ttlSeconds={confirm.ttlSeconds ?? 900}
          resendAfter={confirm.resendAfter ?? 30}
          devCode={confirm.devCode}
          onConfirm={verify}
          onResend={resend}
        />
      </div>
    )
  }

  return (
    <AuthCard title={t('auth.signIn')}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError>{error}</FormError>

        <Field
          label={t('auth.email')}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <PasswordField
          label={t('auth.password')}
          name="password"
          showLabel={t('auth.showPassword')}
          hideLabel={t('auth.hidePassword')}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button type="submit" disabled={busy} className={`${button.primary} w-full`}>
          {busy ? '…' : t('auth.signIn')}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {t('auth.noAccount')}{' '}
        <Link href={`${base}/register${safeNext(next) ? `?next=${encodeURIComponent(safeNext(next)!)}` : ''}`} className="text-ink underline hover:no-underline">
          {t('auth.createAccount')}
        </Link>
      </p>
    </AuthCard>
  )
}
