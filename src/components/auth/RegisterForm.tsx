'use client'

/* Sign-up: the form, then "Confirm your email" with a 6 digit code.
 *
 * The form is checked here with the SAME rules the server uses
 * (lib/auth/register-form.ts), so each error appears under its field at
 * once; the server checks again and its answer wins.
 *
 * Bot guards the person never sees: a hidden "website" field, and the signed
 * time the form was opened (the server refuses a form sent within 3 s — this
 * page simply waits out the rest of those seconds before sending).
 *
 * "Wrong email? Change it" re-sends the same details with the new address;
 * the old code stops working and nothing has to be typed again. */

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import {
  safeNext,
  validateRegistration,
  type RegisterErrorCode,
  type RegisterField,
  type RegisterFormValues,
} from '@/lib/auth/register-form'
import { AuthCard, Field, FormError } from './Field'
import { PasswordField } from './PasswordField'
import { CodeStep, errorText, type CodeResult } from './CodeStep'
import { button } from '@/components/ui'

type Sent = {
  c: string
  sig: string
  email: string
  ttlSeconds: number
  resendAfter: number
  devCode?: string
  sentAt: number
}

type ApiAnswer = {
  status?: string
  error?: string
  fields?: Partial<Record<RegisterField, string>>
  retryAfter?: number
  c?: string
  sig?: string
  email?: string
  ttlSeconds?: number
  resendAfter?: number
  devCode?: string
  linkedOrders?: number
}

const clock = () => Date.now()
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function post(url: string, body: unknown): Promise<ApiAnswer> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return ((await res.json().catch(() => ({}))) as ApiAnswer) ?? {}
  } catch {
    return { status: 'error', error: 'network' }
  }
}

export function RegisterForm({
  locale,
  formToken: initialToken,
  next,
}: {
  locale: Locale
  formToken: string
  next?: string
}) {
  const t = getTranslator(locale)
  const router = useRouter()
  const base = `/${locale}`
  const goTo = safeNext(next) ?? `${base}/account`

  const [form, setForm] = useState<RegisterFormValues>({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    marketingConsent: false,
    acceptTerms: false,
  })
  const [honeypot, setHoneypot] = useState('')
  const [formToken, setFormToken] = useState(initialToken)
  const [fields, setFields] = useState<Partial<Record<RegisterField, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<Sent | null>(null)
  const [changing, setChanging] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newEmailError, setNewEmailError] = useState<string | null>(null)

  const err = (code: string | undefined) => (code ? errorText(t, code) : undefined)
  const errFor = (field: RegisterField) => err(fields[field])

  function update<K extends keyof RegisterFormValues>(key: K, value: RegisterFormValues[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    if (fields[key]) setFields((x) => ({ ...x, [key]: undefined }))
  }

  /* Check one field when the person leaves it — only to show its error. */
  function checkField(key: RegisterField) {
    const { errors } = validateRegistration(form)
    const code = errors[key]
    if (key === 'confirmPassword' && !form.confirmPassword) return
    if (code && (form[key] as unknown) !== '' && key !== 'acceptTerms') {
      setFields((x) => ({ ...x, [key]: code }))
    }
  }

  function codeArrived(data: ApiAnswer) {
    setSent({
      c: data.c!,
      sig: data.sig!,
      email: data.email!,
      ttlSeconds: data.ttlSeconds ?? 900,
      resendAfter: data.resendAfter ?? 30,
      devCode: data.devCode,
      sentAt: clock(),
    })
  }

  function finish() {
    router.push(goTo)
    router.refresh()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const { errors } = validateRegistration(form)
    if (Object.keys(errors).length) {
      setFields(errors as Record<RegisterField, RegisterErrorCode>)
      return
    }
    setFields({})
    setBusy(true)

    /* The server refuses a form sent within 3 s of opening it (bots do that);
       a fast person with autofill just waits the remainder here. */
    const openedAt = Number(formToken.split('.')[0]) || 0
    const early = openedAt + 3200 - clock()
    if (early > 0) await wait(early)

    const data = await post('/api/account/register', { ...form, locale, website: honeypot, formToken })
    setBusy(false)

    if (data.status === 'code_sent') return codeArrived(data)
    if (data.status === 'registered') return finish()

    if (data.error === 'form_expired') {
      /* Open for hours: get a fresh stamp; one more press sends it. */
      const fresh = (await fetch('/api/account/register/token').then((r) => r.json()).catch(() => null)) as {
        formToken?: string
      } | null
      if (fresh?.formToken) setFormToken(fresh.formToken)
      setError(t('reg.formRenewed'))
      return
    }
    if (data.fields && Object.keys(data.fields).length) setFields(data.fields)
    setError(data.error === 'network' ? t('err.network') : err(data.error) ?? t('err.generic'))
  }

  /* ------------------------------------------------------------- step two -- */
  if (sent) {
    const confirm = async (code: string): Promise<CodeResult> => {
      const data = await post('/api/account/register/verify', { c: sent.c, sig: sent.sig, code })
      if (data.status === 'registered') {
        finish()
        return
      }
      return { error: data.error === 'network' ? 'generic' : data.error }
    }
    const resend = async (): Promise<CodeResult> => {
      const data = await post('/api/account/register/resend', { c: sent.c, sig: sent.sig })
      if (data.status === 'code_sent') {
        codeArrived(data)
        return
      }
      return { error: data.error, retryAfter: data.retryAfter }
    }
    const changeEmail = async (e: React.FormEvent) => {
      e.preventDefault()
      setNewEmailError(null)
      const candidate = newEmail.trim()
      const check = validateRegistration({ ...form, email: candidate })
      if (check.errors.email) {
        setNewEmailError(err(check.errors.email) ?? null)
        return
      }
      setBusy(true)
      const data = await post('/api/account/register', {
        ...form,
        email: candidate,
        locale,
        website: honeypot,
        formToken,
        previous: { c: sent.c, sig: sent.sig },
      })
      setBusy(false)
      if (data.status === 'code_sent') {
        setForm((f) => ({ ...f, email: candidate }))
        setChanging(false)
        setNewEmail('')
        codeArrived(data)
        return
      }
      setNewEmailError(err(data.fields?.email ?? data.error) ?? t('err.generic'))
    }

    return (
      <div className="container-x py-14">
        <CodeStep
          locale={locale}
          title={t('auth.verifyTitle')}
          body={t('auth.verifyBody', { email: sent.email })}
          sentAt={sent.sentAt}
          ttlSeconds={sent.ttlSeconds}
          resendAfter={sent.resendAfter}
          devCode={sent.devCode}
          onConfirm={confirm}
          onResend={resend}
        >
          {!changing ? (
            <p className="text-muted">
              {t('reg.wrongEmail')}{' '}
              <button
                type="button"
                className="text-ink underline hover:no-underline"
                onClick={() => {
                  setChanging(true)
                  setNewEmail(sent.email)
                }}
              >
                {t('reg.changeIt')}
              </button>
            </p>
          ) : (
            <form onSubmit={changeEmail} className="space-y-3 border-t border-line pt-5" noValidate>
              <Field
                label={t('reg.newEmail')}
                name="newEmail"
                type="email"
                autoComplete="email"
                autoFocus
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value)
                  setNewEmailError(null)
                }}
                error={newEmailError}
              />
              <div className="flex gap-3">
                <button type="submit" disabled={busy} className={`${button.primary} flex-1`}>
                  {busy ? '…' : t('reg.sendToNew')}
                </button>
                <button type="button" onClick={() => setChanging(false)} className={button.quiet}>
                  {t('reg.cancel')}
                </button>
              </div>
            </form>
          )}
        </CodeStep>
      </div>
    )
  }

  /* ------------------------------------------------------------- step one -- */
  return (
    <AuthCard title={t('auth.createAccount')}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError>{error}</FormError>

        <Field
          label={t('reg.fullName')}
          name="fullName"
          autoComplete="name"
          required
          value={form.fullName}
          onChange={(e) => update('fullName', e.target.value)}
          onBlur={() => checkField('fullName')}
          error={errFor('fullName')}
        />

        <Field
          label={t('auth.email')}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          onBlur={() => checkField('email')}
          error={errFor('email')}
        />

        <Field
          label={t('auth.phone')}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={form.phone}
          onChange={(e) => update('phone', e.target.value)}
          onBlur={() => checkField('phone')}
          error={errFor('phone')}
          hint="+357 99 123456"
        />

        <PasswordField
          label={t('auth.password')}
          name="password"
          showLabel={t('auth.showPassword')}
          hideLabel={t('auth.hidePassword')}
          autoComplete="new-password"
          required
          value={form.password}
          onChange={(e) => update('password', e.target.value)}
          onBlur={() => checkField('password')}
          error={errFor('password')}
          hint={t('auth.passwordHint')}
        />

        <PasswordField
          label={t('auth.confirmPassword')}
          name="confirmPassword"
          showLabel={t('auth.showPassword')}
          hideLabel={t('auth.hidePassword')}
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={(e) => update('confirmPassword', e.target.value)}
          onBlur={() => checkField('confirmPassword')}
          error={errFor('confirmPassword')}
        />

        {/* Honeypot: hidden from people and screen readers, filled by bots. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor="website">Website</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.marketingConsent}
            onChange={(e) => update('marketingConsent', e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]"
          />
          <span>
            {t('auth.marketingOptIn')}
            <span className="mt-0.5 block text-xs text-muted">{t('auth.marketingNote')}</span>
          </span>
        </label>

        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.acceptTerms}
              onChange={(e) => update('acceptTerms', e.target.checked)}
              aria-invalid={fields.acceptTerms ? true : undefined}
              aria-required="true"
              required
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]"
            />
            <span>
              {t('reg.termsBefore')}{' '}
              <Link href={`${base}/privacy`} target="_blank" className="underline hover:no-underline">
                {t('reg.termsLink')}
              </Link>
              <span aria-hidden className="ml-0.5 text-sale">
                *
              </span>
              <span className="sr-only"> ({t('reg.required')})</span>
            </span>
          </label>
          {fields.acceptTerms && (
            <p role="alert" className="mt-1.5 text-xs text-sale">
              {errFor('acceptTerms')}
            </p>
          )}
        </div>

        <button type="submit" disabled={busy} className={`${button.primary} w-full`}>
          {busy ? '…' : t('auth.createAccount')}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {t('auth.haveAccount')}{' '}
        <Link
          href={`${base}/sign-in${safeNext(next) ? `?next=${encodeURIComponent(safeNext(next)!)}` : ''}`}
          className="text-ink underline hover:no-underline"
        >
          {t('auth.signIn')}
        </Link>
      </p>
    </AuthCard>
  )
}
