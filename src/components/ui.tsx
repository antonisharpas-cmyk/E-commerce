/* Shared primitives. Server-safe — no hooks, no client directive. */

import Link from 'next/link'
import type { ReactNode } from 'react'

export const button = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-6 py-3.5 label text-paper shadow-[0_6px_16px_-6px_rgba(17,17,17,0.45)] transition-all duration-200 hover:-translate-y-px hover:bg-ink-soft hover:shadow-[0_10px_22px_-8px_rgba(17,17,17,0.5)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:translate-y-0',
  secondary:
    'inline-flex items-center justify-center gap-2 rounded-xl border border-ink/80 bg-paper px-6 py-3.5 label text-ink transition-all duration-200 hover:-translate-y-px hover:bg-ink hover:text-paper active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40',
  quiet:
    'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 label text-ink-soft transition-colors hover:border-ink hover:text-ink',
}

export function Price({
  listCents,
  finalCents,
  locale = 'en',
  currency = 'EUR',
  size = 'base',
}: {
  listCents: number
  finalCents: number
  locale?: string
  currency?: string
  size?: 'sm' | 'base' | 'lg'
}) {
  const fmt = (c: number) =>
    new Intl.NumberFormat(locale === 'el' ? 'el-GR' : locale === 'ru' ? 'ru-RU' : 'en-IE', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(c / 100)

  const discounted = finalCents < listCents
  const scale =
    size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-[13px]' : 'text-[15px]'

  return (
    <span className={`flex items-baseline gap-2 ${scale}`}>
      <span className={discounted ? 'font-semibold text-sale' : 'font-medium'}>
        {fmt(finalCents)}
      </span>
      {discounted && (
        <span className="text-[0.85em] text-muted line-through">{fmt(listCents)}</span>
      )}
    </span>
  )
}

export function Badge({
  children,
  tone = 'ink',
}: {
  children: ReactNode
  tone?: 'ink' | 'sale' | 'muted'
}) {
  const tones = {
    ink: 'bg-ink text-paper',
    sale: 'bg-sale text-paper',
    muted: 'bg-paper-2 text-ink-soft border border-line',
  }
  return <span className={`label rounded-full px-2.5 py-1 ${tones[tone]}`}>{children}</span>
}

export function SectionHead({
  title,
  sub,
  href,
  hrefLabel,
}: {
  title: string
  sub?: string
  href?: string
  hrefLabel?: string
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-[clamp(1.4rem,3vw,2rem)] font-semibold tracking-tight">{title}</h2>
        {sub && <p className="mt-1.5 text-sm text-muted">{sub}</p>}
      </div>
      {href && hrefLabel && (
        <Link href={href} className="label inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 transition-colors hover:border-ink">
          {hrefLabel}
        </Link>
      )}
    </div>
  )
}

/** Fixed-ratio image frame. Fashion product shots are portrait 3:4, and a
 *  consistent frame stops the grid jumping as images load. */
export function ProductImage({
  src,
  alt,
  priority = false,
  className = '',
}: {
  src: string | null
  alt: string
  priority?: boolean
  className?: string
}) {
  return (
    <div className={`relative aspect-3/4 overflow-hidden rounded-2xl bg-paper-2 ${className}`}>
      {src ? (
        /* eslint-disable-next-line @next/next/no-img-element -- the seed uses
           inline SVG data URIs, which next/image cannot optimise. Swap to
           next/image once real photography is uploaded to a CDN. */
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
        />
      ) : (
        <div className="grid h-full place-items-center text-muted label">No image</div>
      )}
    </div>
  )
}
