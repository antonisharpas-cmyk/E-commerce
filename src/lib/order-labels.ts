/* Words for order statuses in the admin (English, like the rest of the admin). */

export const STATUS_LABEL: Record<string, string> = {
  PAYMENT_PENDING: 'Waiting for payment',
  PAID: 'Paid — to prepare',
  PROCESSING: 'Preparing',
  READY_FOR_PICKUP: 'Ready to collect',
  SHIPPED: 'Sent with BOX NOW',
  DELIVERED: 'Delivered / collected',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
}

export function statusTone(s: string): 'ok' | 'warn' | 'bad' | 'off' {
  return s === 'PAID' ? 'warn' : s === 'CANCELLED' || s === 'REFUNDED' || s === 'PAYMENT_PENDING' ? 'off' : 'ok'
}
