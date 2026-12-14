/* ============================================================================
 * The one photo that stands for a product (or one colour of it) in small
 * places: the bag, the order, the admin lists, recently viewed, search.
 *
 * The same rule as the product page and the cards (see photos.ts), so a
 * customer who chose "White" sees the white shoe in the bag, not whichever
 * photo happens to be first in the product's list:
 *   · for a colour: that colour's first photo, else the shared ones;
 *   · for a product: the colour it leads with (leadColour), the same way.
 * Two queries however many products are asked for.
 * ========================================================================== */

import { asc, inArray } from 'drizzle-orm'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { productImages, productVariants } from '@/db/schema'
import { leadColour, photosForColour } from './photos'

type Img = { productId: string; url: string; colorHex: string | null }

async function load(productIds: string[]) {
  const ids = [...new Set(productIds)]
  if (!ids.length) return { images: new Map<string, Img[]>(), colours: new Map<string, (string | null)[]>() }
  const [imgs, vars] = await Promise.all([
    db
      .select({ productId: productImages.productId, url: productImages.url, colorHex: productVariants.colorHex })
      .from(productImages)
      .leftJoin(productVariants, eq(productVariants.id, productImages.variantId))
      .where(inArray(productImages.productId, ids))
      .orderBy(asc(productImages.position), asc(productImages.createdAt)),
    db
      .select({ productId: productVariants.productId, colorHex: productVariants.colorHex })
      .from(productVariants)
      .where(inArray(productVariants.productId, ids))
      .orderBy(asc(productVariants.position)),
  ])
  const images = new Map<string, Img[]>()
  for (const i of imgs) images.set(i.productId, [...(images.get(i.productId) ?? []), i])
  const colours = new Map<string, (string | null)[]>()
  for (const v of vars) colours.set(v.productId, [...(colours.get(v.productId) ?? []), v.colorHex])
  return { images, colours }
}

/** productId → its thumbnail, in the colour it leads with. */
export async function productThumbnails(productIds: string[]): Promise<Map<string, string>> {
  const { images, colours } = await load(productIds)
  const out = new Map<string, string>()
  for (const [id, list] of images) {
    const first = photosForColour(list, leadColour(list, colours.get(id) ?? []))[0]
    if (first) out.set(id, first.url)
  }
  return out
}

/** For lines that know their colour: key `${productId} ${colorHex}` → thumbnail. */
export async function colourThumbnails(
  lines: { productId: string; colorHex: string | null }[],
): Promise<(productId: string, colorHex: string | null) => string | null> {
  const { images } = await load(lines.map((l) => l.productId))
  return (productId, colorHex) => photosForColour(images.get(productId) ?? [], colorHex)[0]?.url ?? null
}
