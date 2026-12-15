'use client'

/* The buttons that move an order on. Cancelling asks first and says that it
   refunds the card; "Sent with BOX NOW" needs the parcel number. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConfirmDialog } from './ConfirmDialog'
import { btn, input } from './ui'

const LABEL: Record<string, string> = {
  PROCESSING: 'Start preparing',
  READY_FOR_PICKUP: 'Ready to collect',
  SHIPPED: 'Sent with BOX NOW',
  DELIVERED: 'Delivered / collected',
  CANCELLED: 'Cancel order',
}
const EMAIL: Record<string, string> = {
  PROCESSING: 'The customer gets “We’re preparing your order”.',
  READY_FOR_PICKUP: 'The customer gets “Ready to collect” with the shop address and hours.',
  SHIPPED: 'The customer gets “On its way” with the BOX NOW parcel number.',
  DELIVERED: 'The customer gets “Delivered”.',
}

export function OrderActions({
  orderId,
  steps,
  delivery,
  paidByCard,
  payInStoreDue = null,
}: {
  orderId: string
  steps: string[]
  delivery: 'PICKUP' | 'SHIPPING'
  paidByCard: boolean
  /** Pay at the store, not paid yet: the amount to take at the counter. */
  payInStoreDue?: string | null
}) {
  const router = useRouter()
  const [tracking, setTracking] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  async function go(status: string, paidWith?: 'CASH' | 'CARD') {
    setBusy(paidWith ? `${status}:${paidWith}` : status)
    setError(null)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, trackingNumber: status === 'SHIPPED' ? tracking : undefined, paidWith }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (!res.ok || !data.ok) setError(data.message ?? 'Could not change the order.')
      else router.refresh()
    } catch {
      setError('Could not change the order. Check your connection.')
    } finally {
      setBusy(null)
      setConfirm(false)
    }
  }

  if (!steps.length) return <p className="text-sm text-muted">Nothing more to do with this order.</p>
  const forward = steps.filter((s) => s !== 'CANCELLED')

  return (
    <div className="space-y-4">
      {forward.map((s) =>
        s === 'DELIVERED' && payInStoreDue ? (
          <div key={s} className="space-y-2">
            <p className="text-sm">
              Take <strong>{payInStoreDue}</strong> at the counter, then mark it collected.
            </p>
            {(['CASH', 'CARD'] as const).map((m) => (
              <button key={m} type="button" disabled={busy !== null} onClick={() => void go(s, m)} className={`${btn.primary} w-full`}>
                {busy === `${s}:${m}` ? 'Saving…' : m === 'CASH' ? 'Collected, paid in cash' : 'Collected, paid by card'}
              </button>
            ))}
            <p className="text-xs text-muted">The payment is recorded and the customer gets “Collected”.</p>
          </div>
        ) : (
        <div key={s}>
          {s === 'SHIPPED' && (
            <label className="mb-2 block">
              <span className="label mb-1.5 block text-muted">BOX NOW parcel number</span>
              <input value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={80} className={input} />
            </label>
          )}
          <button type="button" disabled={busy !== null || (s === 'SHIPPED' && !tracking.trim())} onClick={() => void go(s)} className={`${btn.primary} w-full`}>
            {busy === s ? 'Saving…' : LABEL[s]}
          </button>
          <p className="mt-1 text-xs text-muted">{EMAIL[s]}</p>
        </div>
        ),
      )}
      {steps.includes('CANCELLED') && (
        <button type="button" disabled={busy !== null} onClick={() => setConfirm(true)} className={`${btn.quiet} text-sale`}>
          Cancel order{paidByCard ? ' and refund' : ''}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-sale">{error}</p>}
      <ConfirmDialog
        open={confirm}
        title="Cancel this order?"
        body={
          paidByCard
            ? 'The full amount is refunded to the customer’s card through Stripe, the pieces go back into stock, and the customer is emailed. This cannot be undone.'
            : 'The pieces go back into stock and the customer is emailed. This cannot be undone.'
        }
        confirmLabel={paidByCard ? 'Cancel and refund' : 'Cancel order'}
        busy={busy === 'CANCELLED'}
        onConfirm={() => void go('CANCELLED')}
        onCancel={() => setConfirm(false)}
      />
      <p className="text-xs text-muted">{delivery === 'PICKUP' ? 'Collect in store.' : 'BOX NOW delivery.'}</p>
    </div>
  )
}
