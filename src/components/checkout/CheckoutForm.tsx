'use client'

/* ============================================================================
 * The checkout form.
 *
 *   1. Not signed in: sign in, create an account, or continue as a guest.
 *   2. Your details (filled in when signed in).
 *   3. How to receive it: collect in the shop (free), or BoxNow delivery to
 *      your address (price and free-delivery rule from the shop's settings).
 *   4. Pay → Stripe's secure payment page. Card details never reach us.
 *      Or, for collection in the shop (when the shop allows it), place the
 *      order now and pay at the counter when collecting (cash or card).
 *
 * Totals shown here are the server's, plus the delivery price the server
 * quoted for each option. The server prices everything again when "Pay" is
 * pressed; nothing typed here can change what is charged.
 * ========================================================================== */

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { button } from '@/components/ui'

type Option = {
  id: string
  kind: 'PICKUP' | 'SHIPPING'
  name: string
  description: string
  priceCents: number
  baseCents: number
  isFree: boolean
  spendMoreForFreeCents: number | null
}
type Line = { key: string; name: string; detail: string; quantity: number; image: string | null; price: string; available: boolean }
type Summary = {
  lines: Line[]
  listTotal: number
  promotionDiscount: number
  promoCode: { code: string; discount: number } | null
  subtotalAfterDiscounts: number
  vatRateBp: number
  currency: string
  promoCodeError: string | null
}
type Prefill = {
  name: string
  email: string
  phone: string
  address: { line1: string; line2: string; city: string; postalCode: string } | null
}

const GUEST_KEY = 'sf_guest_checkout'
const readGuest = () => {
  try {
    return sessionStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}
const subscribeGuest = () => () => {}

export function CheckoutForm({
  locale,
  signedIn,
  testPayments,
  payInStoreEnabled = false,
  prefill,
  options,
  summary,
}: {
  locale: Locale
  signedIn: boolean
  testPayments: boolean
  payInStoreEnabled?: boolean
  prefill: Prefill
  options: Option[]
  summary: Summary
}) {
  const t = getTranslator(locale)
  const base = `/${locale}`
  const money = (c: number) =>
    new Intl.NumberFormat(locale === 'el' ? 'el-GR' : locale === 'ru' ? 'ru-RU' : 'en-IE', { style: 'currency', currency: summary.currency }).format(c / 100)

  /* "Continue as guest" is remembered for this tab. Read after hydration
     (the server cannot see sessionStorage), so the first paint matches. */
  const storedGuest = useSyncExternalStore(subscribeGuest, readGuest, () => false)
  const [chosenGuest, setGuest] = useState(false)
  const guest = chosenGuest || storedGuest
  const [f, setF] = useState({
    name: prefill.name,
    email: prefill.email,
    phone: prefill.phone,
    line1: prefill.address?.line1 ?? '',
    line2: prefill.address?.line2 ?? '',
    city: prefill.address?.city ?? '',
    postalCode: prefill.address?.postalCode ?? '',
    note: '',
  })
  const [optionId, setOptionId] = useState(options[0]?.id ?? '')
  const [payChoice, setPayChoice] = useState<'card' | 'in_store'>('card')
  const [terms, setTerms] = useState(false)
  const [website, setWebsite] = useState('')
  const [fe, setFe] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const option = options.find((o) => o.id === optionId)
  const shipping = option?.kind === 'SHIPPING'
  /* Paying at the shop only exists for collection; shipping always pays by card. */
  const canPayInStore = payInStoreEnabled && option?.kind === 'PICKUP'
  const payInStore = canPayInStore && payChoice === 'in_store'
  const total = summary.subtotalAfterDiscounts + (option?.priceCents ?? 0)
  const vat = Math.round(total - (total * 10_000) / (10_000 + summary.vatRateBp))
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF((x) => ({ ...x, [k]: e.target.value }))
    if (fe[k]) setFe((x) => ({ ...x, [k]: '' }))
  }

  /* ------------------------------------------------------------ the gate -- */
  if (!signedIn && !guest) {
    const next = encodeURIComponent(`${base}/checkout`)
    const card =
      'group flex w-full items-center gap-4 rounded-2xl border border-line bg-paper p-5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-[0_12px_28px_-14px_rgba(0,0,0,0.35)] sm:p-6'
    const icon = 'grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper-2 text-ink transition-colors group-hover:bg-ink group-hover:text-paper'
    const arrow = 'grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-ink transition-all group-hover:translate-x-0.5 group-hover:border-ink'
    const svg = (d: React.ReactNode) => (
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {d}
      </svg>
    )
    const go = <span aria-hidden className={arrow}>{svg(<path d="M5 12h14M13 6l6 6-6 6" />)}</span>
    return (
      <div className="mx-auto mt-6 w-full max-w-xl">
        <div className="text-center">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('checkout.gateTitle')}</h2>
        </div>
        <div className="mt-7 space-y-3">
          <Link href={`${base}/sign-in?next=${next}`} className={card}>
            <span className={icon}>{svg(<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.9-3.6 3.6-5.5 7-5.5s6.1 1.9 7 5.5" /></>)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('checkout.haveAccount')}</span>
              <span className="text-sm text-muted">{t('checkout.haveAccountHelp')}</span>
            </span>
            {go}
          </Link>
          <Link href={`${base}/register?next=${next}`} className={card}>
            <span className={icon}>{svg(<><circle cx="10" cy="8.5" r="3.5" /><path d="M3 20c.9-3.6 3.6-5.5 7-5.5 1.6 0 3 .4 4.2 1.2M18 13v6M15 16h6" /></>)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('checkout.newAccount')}</span>
              <span className="text-sm text-muted">{t('checkout.newAccountHelp')}</span>
            </span>
            {go}
          </Link>
          <div className="flex items-center gap-3 py-1 text-xs uppercase tracking-widest text-muted">
            <span className="h-px flex-1 bg-line" />
            {t('checkout.or')}
            <span className="h-px flex-1 bg-line" />
          </div>
          <button
            type="button"
            className={`${card} border-ink`}
            onClick={() => {
              try {
                sessionStorage.setItem(GUEST_KEY, '1')
              } catch {
                /* private mode: the choice lasts for this page only */
              }
              setGuest(true)
            }}
          >
            <span className={icon}>{svg(<><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('checkout.guest')}</span>
              <span className="text-sm text-muted">{t('checkout.guestHelp')}</span>
            </span>
            {go}
          </button>
        </div>
      </div>
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const x: Record<string, string> = {}
    if (f.name.trim().length < 2) x.name = t('checkout.errName')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) x.email = t('checkout.errEmail')
    if (f.phone.replace(/\D/g, '').length < 8) x.phone = t('checkout.errPhone')
    if (!option) x.delivery = t('checkout.errDelivery')
    if (shipping) {
      if (f.line1.trim().length < 3) x.line1 = t('checkout.errLine1')
      if (f.city.trim().length < 2) x.city = t('checkout.errCity')
      if (!/^\d{4}$/.test(f.postalCode.trim())) x.postalCode = t('checkout.errPostcode')
    }
    if (!terms) x.terms = t('checkout.errTerms')
    setFe(x)
    setError(null)
    if (Object.values(x).some(Boolean)) return
    setBusy(true)
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: f.name,
          email: f.email,
          phone: f.phone,
          deliveryOptionId: optionId,
          address: shipping ? { line1: f.line1, line2: f.line2 || null, city: f.city, postalCode: f.postalCode } : null,
          note: f.note || null,
          paymentMethod: payInStore ? 'in_store' : 'card',
          acceptTerms: true,
          locale,
          website,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; message?: string; error?: string }
      if (!res.ok || !data.ok || !data.url) {
        setError(data.error === 'UNAVAILABLE' ? t('checkout.errUnavailable') : (data.message ?? t('err.generic')))
        setBusy(false)
        return
      }
      window.location.assign(data.url)
    } catch {
      setError(t('err.network'))
      setBusy(false)
    }
  }

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`co-${k}`} className="label block text-muted">
        {label}
      </label>
      <input
        id={`co-${k}`}
        value={f[k]}
        onChange={set(k)}
        aria-invalid={fe[k] ? true : undefined}
        aria-describedby={fe[k] ? `co-${k}-err` : undefined}
        className={`rounded-xl mt-2 w-full border px-3.5 py-3 text-[15px] outline-none focus:border-ink ${fe[k] ? 'border-sale' : 'border-line'}`}
        {...props}
      />
      {fe[k] && (
        <p id={`co-${k}-err`} role="alert" className="mt-1.5 text-xs text-sale">
          {fe[k]}
        </p>
      )}
    </div>
  )

  return (
    <form onSubmit={submit} noValidate className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-10">
        {/* ------------------------------------------------------ details */}
        <section>
          <h2 className="label mb-4">{t('checkout.details')}</h2>
          {!signedIn && (
            <p className="-mt-2 mb-4 text-sm text-muted">
              {t('checkout.guestNote')}{' '}
              <Link href={`${base}/sign-in?next=${encodeURIComponent(`${base}/checkout`)}`} className="text-ink underline">
                {t('auth.signIn')}
              </Link>
            </p>
          )}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" />
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">{field('name', t('checkout.name'), { autoComplete: 'name', required: true })}</div>
            {field('email', t('auth.email'), { type: 'email', autoComplete: 'email', required: true })}
            {field('phone', t('auth.phone'), { type: 'tel', autoComplete: 'tel', required: true, placeholder: '+357 99 123456' })}
          </div>
        </section>

        {/* ----------------------------------------------------- delivery */}
        <section>
          <h2 className="label mb-4">{t('checkout.delivery')}</h2>
          <fieldset className="space-y-3">
            <legend className="sr-only">{t('checkout.delivery')}</legend>
            {options.map((o) => (
              <label key={o.id} className={`rounded-xl flex cursor-pointer items-start gap-3 border p-4 transition-colors ${optionId === o.id ? 'border-ink' : 'border-line hover:border-ink-soft'}`}>
                <input type="radio" name="delivery" checked={optionId === o.id} onChange={() => setOptionId(o.id)} className="mt-1 accent-[var(--color-ink)]" />
                <span className="flex-1">
                  <span className="flex justify-between gap-3">
                    <span className="font-medium">{o.name}</span>
                    <span className="shrink-0 text-sm">
                      {o.isFree ? (
                        <>
                          {o.baseCents > 0 && <span className="mr-1.5 text-muted line-through">{money(o.baseCents)}</span>}
                          <span className="text-ok">{t('cart.free')}</span>
                        </>
                      ) : (
                        money(o.priceCents)
                      )}
                    </span>
                  </span>
                  {o.description && <span className="mt-0.5 block text-sm text-muted">{o.description}</span>}
                  {o.kind === 'SHIPPING' && o.spendMoreForFreeCents ? (
                    <span className="mt-0.5 block text-xs text-muted">{t('cart.spendMoreForFree', { amount: money(o.spendMoreForFreeCents) })}</span>
                  ) : null}
                </span>
              </label>
            ))}
          </fieldset>
          {fe.delivery && <p role="alert" className="mt-1.5 text-xs text-sale">{fe.delivery}</p>}

          {canPayInStore && (
            <fieldset className="mt-6 space-y-3">
              <legend className="label mb-3">{t('checkout.payment')}</legend>
              {(['card', 'in_store'] as const).map((m) => (
                <label key={m} className={`rounded-xl flex cursor-pointer items-start gap-3 border p-4 transition-colors ${payChoice === m ? 'border-ink' : 'border-line hover:border-ink-soft'}`}>
                  <input type="radio" name="payment" checked={payChoice === m} onChange={() => setPayChoice(m)} className="mt-1 accent-[var(--color-ink)]" />
                  <span className="flex-1">
                    <span className="block font-medium">{m === 'card' ? t('checkout.payCard') : t('checkout.payInStore')}</span>
                    <span className="mt-0.5 block text-sm text-muted">{m === 'card' ? t('checkout.payCardNote') : t('checkout.payInStoreNote')}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {shipping && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">{field('line1', t('checkout.line1'), { autoComplete: 'address-line1' })}</div>
              <div className="sm:col-span-2">{field('line2', t('checkout.line2'), { autoComplete: 'address-line2' })}</div>
              {field('city', t('checkout.city'), { autoComplete: 'address-level2' })}
              {field('postalCode', t('checkout.postcode'), { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 4 })}
            </div>
          )}
        </section>

        <section>
          <label htmlFor="co-note" className="label block text-muted">
            {t('checkout.note')}
          </label>
          <textarea id="co-note" value={f.note} onChange={set('note')} rows={2} maxLength={500} className="rounded-xl mt-2 w-full border border-line px-3.5 py-3 text-[15px] outline-none focus:border-ink" />
        </section>
      </div>

      {/* --------------------------------------------------------- summary */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-line p-6">
          <h2 className="label mb-4">{t('checkout.summary')}</h2>
          <ul className="divide-y divide-[var(--color-line)]">
            {summary.lines.map((l) => (
              <li key={l.key} className="flex gap-3 py-3">
                <span className="relative h-16 w-12 shrink-0 overflow-hidden bg-paper-2">
                  {l.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.image} alt="" className="h-full w-full object-cover" />
                  )}
                  <span className="absolute -right-0 -top-0 grid h-5 min-w-5 place-items-center bg-ink px-1 text-[10px] font-semibold text-paper">{l.quantity}</span>
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-medium">{l.name}</span>
                  {l.detail && <span className="block text-xs text-muted">{l.detail}</span>}
                  {!l.available && <span className="block text-xs text-sale">{t('checkout.lineUnavailable')}</span>}
                </span>
                <span className="text-sm">{l.price}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.subtotal')}</dt>
              <dd>{money(summary.listTotal)}</dd>
            </div>
            {summary.promotionDiscount > 0 && (
              <div className="flex justify-between text-sale">
                <dt>{t('cart.discount')}</dt>
                <dd>−{money(summary.promotionDiscount)}</dd>
              </div>
            )}
            {summary.promoCode && (
              <div className="flex justify-between text-sale">
                <dt>
                  {t('cart.promoDiscount')} <span className="text-muted">{summary.promoCode.code}</span>
                </dt>
                <dd>−{money(summary.promoCode.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.delivery')}</dt>
              <dd>{option ? (option.priceCents === 0 ? t('cart.free') : money(option.priceCents)) : ''}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
              <dt>{t('cart.total')}</dt>
              <dd>{money(total)}</dd>
            </div>
            <p className="text-right text-xs text-muted">{t('cart.vatIncluded', { amount: money(vat) })}</p>
          </dl>
          {summary.promoCodeError && (
            <p role="alert" className="mt-3 text-xs text-sale">
              {summary.promoCodeError}{' '}
              <Link href={`${base}/cart`} className="underline">
                {t('checkout.editBag')}
              </Link>
            </p>
          )}

          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={terms} onChange={(e) => { setTerms(e.target.checked); if (fe.terms) setFe((x) => ({ ...x, terms: '' })) }} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]" />
            <span>
              {t('checkout.termsBefore')}{' '}
              <Link href={`${base}/privacy`} target="_blank" className="underline">
                {t('checkout.termsLink')}
              </Link>
            </span>
          </label>
          {fe.terms && <p role="alert" className="mt-1.5 text-xs text-sale">{fe.terms}</p>}
          {error && (
            <p role="alert" className="rounded-2xl mt-4 border border-sale/40 bg-sale/5 px-3 py-2 text-sm text-sale">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy || Boolean(summary.promoCodeError)} className={`${button.primary} mt-5 w-full`}>
            {busy ? (payInStore ? t('checkout.placing') : t('checkout.redirecting')) : payInStore ? t('checkout.placeOrder', { amount: money(total) }) : t('checkout.pay', { amount: money(total) })}
          </button>
          <p className="mt-3 text-center text-xs text-muted">{payInStore ? t('checkout.payInStoreFoot') : testPayments ? t('checkout.testMode') : t('checkout.secure')}</p>
          <Link href={`${base}/cart`} className="mt-3 block text-center text-xs text-muted underline hover:text-ink">
            {t('checkout.editBag')}
          </Link>
        </div>
      </aside>
    </form>
  )
}
