'use client'

/* My account → My details. Three cards:
 *
 *   Personal details   name, email (changed with a code), password, mobile, language
 *   Delivery address   saved for quick checkout — add, change, remove
 *   How we contact you offers and news, by email and by SMS (toggles)
 *
 * Each value has its own Edit button just before it; editing happens in
 * place with Save / Cancel, and saves at once — no page reload. */

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, LOCALE_LABELS, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { errorText } from '@/components/auth/CodeStep'
import { ChangeEmail } from './ChangeEmail'
import { ChangePassword } from './ChangePassword'

type Address = { line1: string; line2: string | null; city: string; postalCode: string } | null
type Prefs = { offersEmail: 'on' | 'pending' | 'off'; offersSms: boolean; newsEmail: boolean; newsSms: boolean }

async function send(url: string, method: string, body?: unknown) {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return ((await res.json().catch(() => ({}))) ?? {}) as { status?: string; error?: string; fields?: Record<string, string>; preferences?: Prefs }
  } catch {
    return { status: 'error', error: 'generic' }
  }
}

const card = 'rounded-2xl border border-line bg-paper'
const pencil = (
  <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="m13.5 6.5 4 4" />
  </svg>
)
const editBtn =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink'
const saveBtn = 'rounded-full bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-ink-soft disabled:opacity-40'
const cancelBtn = 'rounded-full border border-line px-4 py-2 text-xs font-medium hover:border-ink'
const field = 'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-ink focus:ring-4 focus:ring-ink/5'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 px-5 py-4 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <span className="text-sm text-muted">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** One editable value: [Edit] value → field [Save] [Cancel]. */
function Editable({
  label,
  value,
  shown,
  input,
  locale,
  onSave,
}: {
  label: string
  value: string
  shown?: ReactNode
  input: (v: string, set: (v: string) => void) => ReactNode
  locale: Locale
  onSave: (v: string) => Promise<string | null>
}) {
  const t = getTranslator(locale)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  return (
    <Row label={label}>
      {editing ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            const err = await onSave(draft)
            setBusy(false)
            if (err) setError(err)
            else {
              setEditing(false)
              setSaved(true)
            }
          }}
        >
          <div className="min-w-0 flex-1 basis-56">{input(draft, setDraft)}</div>
          <button type="submit" disabled={busy} className={saveBtn}>
            {busy ? '…' : t('details.save')}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={cancelBtn}>
            {t('reg.cancel')}
          </button>
          {error && (
            <p role="alert" className="w-full text-xs text-sale">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(value)
              setEditing(true)
              setSaved(false)
            }}
            className={editBtn}
            aria-label={`${t('details.edit')}: ${label}`}
          >
            {pencil}
            {t('details.edit')}
          </button>
          <span className="min-w-0 break-words font-medium">{shown ?? (value || t('details.notSet'))}</span>
          {saved && <span className="text-xs text-ok">✓ {t('details.saved')}</span>}
        </div>
      )}
    </Row>
  )
}

function Toggle({ on, busy, label, onChange }: { on: boolean; busy?: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50 ${
        on ? 'border-ink bg-ink' : 'border-line-strong bg-paper-2'
      }`}
    >
      <span className={`absolute left-0.5 h-[22px] w-[22px] rounded-full bg-paper shadow transition-transform duration-200 ${on ? 'translate-x-5' : ''}`} />
    </button>
  )
}

export function DetailsEditor({
  locale,
  user,
  pendingEmail,
  address: initialAddress,
  prefs: initialPrefs,
}: {
  locale: Locale
  user: { fullName: string; email: string; phone: string; language: Locale }
  pendingEmail: string | null
  address: Address
  prefs: Prefs
}) {
  const t = getTranslator(locale)
  const router = useRouter()
  const [address, setAddress] = useState<Address>(initialAddress)
  const [addrEditing, setAddrEditing] = useState(false)
  const [addrDraft, setAddrDraft] = useState({ line1: '', line2: '', city: '', postalCode: '' })
  const [addrErrors, setAddrErrors] = useState<Record<string, string>>({})
  const [addrBusy, setAddrBusy] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [prefBusy, setPrefBusy] = useState<string | null>(null)

  const saveProfile = async (patch: Record<string, string>) => {
    const data = await send('/api/account/profile', 'PATCH', patch)
    if (data.status === 'saved') {
      router.refresh()
      return null
    }
    const code = data.fields ? Object.values(data.fields)[0] : data.error
    return errorText(t, code)
  }

  const togglePref = async (key: keyof Prefs, on: boolean) => {
    const before = prefs
    setPrefs((p) => ({ ...p, [key]: key === 'offersEmail' ? (on ? 'on' : 'off') : on }))
    setPrefBusy(key)
    const data = await send('/api/account/preferences', 'PATCH', { key, on })
    setPrefBusy(null)
    if (data.status === 'saved' && data.preferences) setPrefs(data.preferences)
    else setPrefs(before)
  }

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------ personal */}
      <section className={card}>
        <h2 className="border-b border-line px-5 py-4 font-semibold">{t('details.personal')}</h2>
        <div className="divide-y divide-[var(--color-line)]">
          <Editable
            locale={locale}
            label={t('reg.fullName')}
            value={user.fullName}
            input={(v, set) => <input className={field} value={v} onChange={(e) => set(e.target.value)} autoComplete="name" autoFocus />}
            onSave={(v) => (v.trim() ? saveProfile({ fullName: v.trim() }) : Promise.resolve(t('reg.err.name_required')))}
          />
          <Row label={t('auth.email')}>
            <div className="flex flex-wrap items-start gap-3 [&>div]:py-0">
              <ChangeEmail locale={locale} pendingEmail={pendingEmail} inline currentEmail={user.email} />
            </div>
          </Row>
          <Row label={t('auth.password')}>
            <ChangePassword locale={locale} editBtn={editBtn} saveBtn={saveBtn} cancelBtn={cancelBtn} pencil={pencil} />
          </Row>
          <Editable
            locale={locale}
            label={t('auth.phone')}
            value={user.phone}
            input={(v, set) => (
              <input className={field} type="tel" inputMode="tel" value={v} onChange={(e) => set(e.target.value)} autoComplete="tel" autoFocus />
            )}
            onSave={(v) => saveProfile({ phone: v })}
          />
          <Editable
            locale={locale}
            label={t('nav.language')}
            value={user.language}
            shown={LOCALE_LABELS[user.language]}
            input={(v, set) => (
              <select className={field} value={v} onChange={(e) => set(e.target.value)}>
                {LOCALES.map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABELS[code]}
                  </option>
                ))}
              </select>
            )}
            onSave={(v) => saveProfile({ locale: v })}
          />
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">{t('details.languageNote')}</p>
      </section>

      {/* ------------------------------------------------------- address */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-semibold">{t('details.address')}</h2>
            <p className="text-xs text-muted">{t('details.addressSub')}</p>
          </div>
        </div>
        {addrEditing ? (
          <form
            className="grid gap-3 px-5 py-5 sm:grid-cols-2"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault()
              setAddrBusy(true)
              setAddrErrors({})
              const data = await send('/api/account/address', 'PUT', addrDraft)
              setAddrBusy(false)
              if (data.status === 'saved') {
                setAddress({ ...addrDraft, line2: addrDraft.line2 || null })
                setAddrEditing(false)
                router.refresh()
              } else setAddrErrors(data.fields ?? { line1: 'generic' })
            }}
          >
            {(
              [
                ['line1', t('checkout.line1'), 'address-line1', 'sm:col-span-2'],
                ['line2', t('checkout.line2'), 'address-line2', 'sm:col-span-2'],
                ['city', t('checkout.city'), 'address-level2', ''],
                ['postalCode', t('checkout.postcode'), 'postal-code', ''],
              ] as const
            ).map(([key, label, ac, span]) => (
              <label key={key} className={`block ${span}`}>
                <span className="label mb-1.5 block text-muted">{label}</span>
                <input
                  className={field}
                  value={addrDraft[key]}
                  autoComplete={ac}
                  inputMode={key === 'postalCode' ? 'numeric' : undefined}
                  onChange={(e) => setAddrDraft((d) => ({ ...d, [key]: e.target.value }))}
                  aria-invalid={addrErrors[key] ? true : undefined}
                />
                {addrErrors[key] && <span className="mt-1 block text-xs text-sale">{t(key === 'postalCode' ? 'details.errPostal' : 'details.errAddress')}</span>}
              </label>
            ))}
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" disabled={addrBusy} className={saveBtn}>
                {addrBusy ? '…' : t('details.saveAddress')}
              </button>
              <button type="button" onClick={() => setAddrEditing(false)} className={cancelBtn}>
                {t('reg.cancel')}
              </button>
            </div>
          </form>
        ) : address ? (
          <div className="flex flex-wrap items-center gap-3 px-5 py-4">
            <button
              type="button"
              className={editBtn}
              aria-label={`${t('details.edit')}: ${t('details.address')}`}
              onClick={() => {
                setAddrDraft({ line1: address.line1, line2: address.line2 ?? '', city: address.city, postalCode: address.postalCode })
                setAddrEditing(true)
              }}
            >
              {pencil}
              {t('details.edit')}
            </button>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-medium">
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ''}
              </span>
              <span className="block text-muted">
                {address.postalCode} {address.city}, Cyprus
              </span>
            </p>
            <button
              type="button"
              onClick={async () => {
                await send('/api/account/address', 'DELETE')
                setAddress(null)
                router.refresh()
              }}
              className="text-xs text-muted underline hover:text-sale"
            >
              {t('details.remove')}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 px-5 py-4">
            <button
              type="button"
              className={editBtn}
              onClick={() => {
                setAddrDraft({ line1: '', line2: '', city: '', postalCode: '' })
                setAddrEditing(true)
              }}
            >
              + {t('details.addAddress')}
            </button>
            <span className="text-sm text-muted">{t('details.noAddress')}</span>
          </div>
        )}
      </section>

      {/* --------------------------------------------------- preferences */}
      <section id="preferences" className={`${card} scroll-mt-28`}>
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-semibold">{t('details.contactPrefs')}</h2>
          <p className="text-xs text-muted">{t('details.contactPrefsSub')}</p>
        </div>
        {(
          [
            ['offers', t('details.offers'), t('details.offersSub'), 'offersEmail', 'offersSms'],
            ['news', t('details.news'), t('details.newsSub'), 'newsEmail', 'newsSms'],
          ] as const
        ).map(([key, title, sub, emailKey, smsKey]) => (
          <div key={key} className="grid gap-3 border-b border-line px-5 py-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6">
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-muted">{sub}</p>
              {emailKey === 'offersEmail' && prefs.offersEmail === 'pending' && (
                <p className="mt-1 text-xs text-ink">{t('details.offersPending')}</p>
              )}
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <Toggle
                label={`${title}, Email`}
                on={emailKey === 'offersEmail' ? prefs.offersEmail !== 'off' : prefs[emailKey]}
                busy={prefBusy === emailKey}
                onChange={(on) => togglePref(emailKey, on)}
              />
              Email
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Toggle label={`${title}, SMS`} on={prefs[smsKey]} busy={prefBusy === smsKey} onChange={(on) => togglePref(smsKey, on)} />
              SMS
            </label>
          </div>
        ))}
        <p className="border-t border-line px-5 py-3 text-xs text-muted">{t('details.serviceNote')}</p>
      </section>
    </div>
  )
}
