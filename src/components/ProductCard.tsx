import Link from 'next/link'
import type { Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { t as tr, type ProductCard as ProductCardData } from '@/lib/catalog'
import { Badge, Price } from './ui'
import { CardPhotos } from './CardPhotos'

/* Section 5: image, name, price, sale price, discount %, sizes, availability. */
export function ProductCard({
  product,
  locale,
  priority = false,
}: {
  product: ProductCardData
  locale: Locale
  priority?: boolean
}) {
  const t = getTranslator(locale)
  const href = `/${locale}/products/${product.slug}`

  return (
    <article className="group">
      <CardPhotos
        href={href}
        priority={priority}
        dim={product.soldOut}
        images={product.images.map((image) => ({
          src: image.url,
          alt: tr(image.alt, locale) || tr(product.name, locale),
        }))}
        labels={{ prev: t('gallery.prev'), next: t('gallery.next'), photo: t('gallery.photo') }}
      >
        <div className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1">
          {product.isOnSale && product.discountPercent > 0 && !product.soldOut && (
            <Badge tone="sale">{t('card.saleBadge', { percent: product.discountPercent })}</Badge>
          )}
        </div>

        {/* Sold out stays clickable and looks deliberate, not broken: the
            photo softens a little and a quiet band says why. */}
        {product.soldOut && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-paper/85 py-2 text-center backdrop-blur-sm">
            <span className="label text-ink">{t('card.soldOut')}</span>
          </div>
        )}
      </CardPhotos>

      <div className="mt-3">
        <h3 className="text-sm leading-snug">
          <Link href={href} className="hover:underline">
            {tr(product.name, locale)}
          </Link>
        </h3>

        <div className="mt-1.5">
          <Price
            listCents={product.listCents}
            finalCents={product.finalCents}
            locale={locale}
            size="sm"
          />
        </div>

        {/* Size availability at a glance — sold-out sizes are struck through
            rather than hidden, so the customer can see the run is incomplete. */}
        {product.sizes.length > 1 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t('list.size')}>
            {product.sizes
              /* One entry per size, even when several colours share it. */
              .filter(
                (s, i, arr) => arr.findIndex((other) => other.size === s.size) === i,
              )
              .map((s) => (
                <li
                  key={s.size}
                  className={`text-[11px] ${
                    s.available > 0 ? 'text-ink-soft' : 'text-line-strong line-through'
                  }`}
                >
                  {s.size}
                </li>
              ))}
          </ul>
        )}
      </div>
    </article>
  )
}
