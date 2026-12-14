'use client'

/* My details → Password: [Change] •••••••• → current password, the new one
 * twice, [Save] [Cancel]. Checked again on the server; on success the other
 * devices are signed out and this one stays signed in. */

import { useState } from 'react'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { PasswordField } from '@/components/auth/PasswordField'
import { errorText } from '@/components/auth/CodeStep'

type Fields = Partial<Record<'currentPassword' | 'newPassword' | 'confirmPassword', string>>

export function ChangePassword({
  locale,
  editBtn,
  saveBtn,
  cancelBtn,
  pencil,
}: {
  locale: Locale
  editBtn: string
  saveBtn: string
  cancelBtn: string
  pencil: React.ReactNode
}) {
  const t = getTranslator(locale)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Fields>({})
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const show = { showLabel: t('auth.showPassword'), hideLabel: t('auth.hidePassword') }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setFields({})
    setError(null)
    /* Quick checks for instant feedback; the server checks it all again. */
    if (form.newPassword !== form.confirmPassword) {
      setFields({ confirmPassword: 'password_mismatch' })
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = (await res.json().catch(() => ({}))) as { status?: string; error?: string; fields?: Fields }
      if (data.status === 'changed') {
        setOpen(false)
        setDone(true)
        setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      } else if (data.fields) {
        setFields(data.fields)
      } else {
        setError(errorText(t, data.error ?? 'generic'))
      }
    } catch {
      setError(t('err.network'))
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setDone(false)
          }}
          className={editBtn}
          aria-label={`${t('details.changePassword')}: ${t('auth.password')}`}
        >
          {pencil}
          {t('details.changePassword')}
        </button>
        <span className="font-medium tracking-[0.2em]" aria-hidden>
          ••••••••
        </span>
        {done && <span className="text-xs text-ok">✓ {t('details.passwordChanged')}</span>}
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="grid max-w-md gap-4" noValidate>
      <PasswordField
        name="currentPassword"
        label={t('details.currentPassword')}
        autoComplete="current-password"
        value={form.currentPassword}
        onChange={set('currentPassword')}
        error={fields.currentPassword ? errorText(t, fields.currentPassword) : null}
        autoFocus
        required
        {...show}
      />
      <PasswordField
        name="newPassword"
        label={t('details.newPassword')}
        autoComplete="new-password"
        value={form.newPassword}
        onChange={set('newPassword')}
        hint={t('auth.passwordHint')}
        error={fields.newPassword ? errorText(t, fields.newPassword) : null}
        required
        {...show}
      />
      <PasswordField
        name="confirmPassword"
        label={t('details.confirmNewPassword')}
        autoComplete="new-password"
        value={form.confirmPassword}
        onChange={set('confirmPassword')}
        error={fields.confirmPassword ? errorText(t, fields.confirmPassword) : null}
        required
        {...show}
      />
      {error && (
        <p role="alert" className="text-xs text-sale">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className={saveBtn}>
          {busy ? '…' : t('details.save')}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setFields({})
            setError(null)
            setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
          }}
          className={cancelBtn}
        >
          {t('reg.cancel')}
        </button>
      </div>
      <p className="text-xs text-muted">{t('details.passwordNote')}</p>
    </form>
  )
}
