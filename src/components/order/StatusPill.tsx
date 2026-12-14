/* An order's status as a coloured pill, the same everywhere a customer sees
   it: amber while we work on it, blue when it is on its way or ready, green
   when done, red when cancelled. */

const TONE: Record<string, string> = {
  PAID: 'bg-[#fff4df] text-[#8a5800]',
  PROCESSING: 'bg-[#fff4df] text-[#8a5800]',
  READY_FOR_PICKUP: 'bg-[#e7effb] text-[#1d4e89]',
  SHIPPED: 'bg-[#e7effb] text-[#1d4e89]',
  DELIVERED: 'bg-[#e5f3ea] text-ok',
  CANCELLED: 'bg-sale/10 text-sale',
  REFUNDED: 'bg-sale/10 text-sale',
}

export function StatusPill({ status, label }: { status: string; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONE[status] ?? 'bg-paper-2 text-ink-soft'}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}
