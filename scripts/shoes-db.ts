/* Inserting the shoes (scripts/shoes.ts) — shared by the full seed and by
   `npm run db:shoes`. Idempotent: an existing category or product is left
   exactly as it is. */

import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../src/db'
import { categories, inventory, productImages, productVariants, products } from '../src/db/schema'
import { artUrl, categoryArtUrl } from './art-manifest'
import { SHOE_CATEGORY, SHOE_SIZE_GUIDE, SHOES } from './shoes'

export async function insertShoes(): Promise<{ categories: number; products: number; variants: number }> {
  let newCategories = 0
  let newProducts = 0
  let newVariants = 0
  const shoeCategory = new Map<string, string>()

  for (const parentSlug of ['men', 'women'] as const) {
    const [parent] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.slug, parentSlug), isNull(categories.parentId)))
      .limit(1)
    if (!parent) throw new Error(`No "${parentSlug}" department — run npm run db:seed first.`)

    const [existing] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.slug, SHOE_CATEGORY.slug), eq(categories.parentId, parent.id)))
      .limit(1)
    if (existing) {
      shoeCategory.set(parentSlug, existing.id)
      continue
    }
    const siblings = await db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, parent.id))
    const [created] = await db
      .insert(categories)
      .values({
        parentId: parent.id,
        slug: SHOE_CATEGORY.slug,
        name: SHOE_CATEGORY.name,
        position: siblings.length,
        imageUrl: categoryArtUrl(`${parentSlug}-shoes`),
        isActive: true,
      })
      .returning({ id: categories.id })
    shoeCategory.set(parentSlug, created.id)
    newCategories++
  }

  for (const spec of SHOES) {
    const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.slug, spec.slug)).limit(1)
    if (exists) continue

    const [product] = await db
      .insert(products)
      .values({
        categoryId: shoeCategory.get(spec.parent)!,
        slug: spec.slug,
        name: spec.name,
        summary: spec.summary,
        description: spec.description,
        priceCents: spec.priceCents,
        salePriceCents: spec.salePriceCents ?? null,
        seoTitle: spec.name,
        seoDescription: spec.summary,
        sizeGuide: SHOE_SIZE_GUIDE,
        isActive: true,
        publishedAt: new Date(),
      })
      .returning({ id: products.id })
    newProducts++

    await db.insert(productImages).values([
      { productId: product.id, url: artUrl(spec.slug), alt: spec.name, width: 900, height: 1200, position: 0 },
      {
        productId: product.id,
        url: artUrl(spec.slug, true),
        alt: { en: `${spec.name.en} — other side`, el: `${spec.name.el} — άλλη πλευρά`, ru: `${spec.name.ru} — другая сторона` },
        width: 900,
        height: 1200,
        position: 1,
      },
    ])

    let position = 0
    for (const color of spec.colors) {
      for (const size of spec.sizes) {
        const [variant] = await db
          .insert(productVariants)
          .values({
            productId: product.id,
            sku: `${spec.slug.slice(0, 14).toUpperCase().replace(/[^A-Z0-9]/g, '')}-${color.hex.slice(1, 4).toUpperCase()}-${size}`,
            size,
            colorName: color.name,
            colorHex: color.hex,
            position: position++,
            isActive: true,
          })
          .returning({ id: productVariants.id })
        /* The second colour carries a little less stock than the first. */
        const base = spec.stock[size] ?? 3
        await db.insert(inventory).values({
          variantId: variant.id,
          onHand: color === spec.colors[0] ? base : Math.max(0, base - 2),
          reserved: 0,
          lowStockThreshold: 3,
        })
        newVariants++
      }
    }
  }
  return { categories: newCategories, products: newProducts, variants: newVariants }
}

/** The rest of the catalogue (scripts/catalogue-more.ts), same rules: only
 *  what is missing is added. Run after insertShoes (it needs Shoes). */
export async function insertMore(): Promise<{ products: number; variants: number }> {
  const { MORE } = await import('./catalogue-more')
  const rows = await db.select({ id: categories.id, slug: categories.slug, parentId: categories.parentId }).from(categories)
  const bySlug = new Map(rows.filter((r) => !r.parentId).map((r) => [r.slug, r.id]))
  const childId = (parent: string, slug: string) =>
    rows.find((r) => r.parentId === bySlug.get(parent) && r.slug === slug)?.id

  let newProducts = 0
  let newVariants = 0
  for (const spec of MORE) {
    const categoryId = childId(spec.parent, spec.category)
    if (!categoryId) throw new Error(`No category ${spec.parent}/${spec.category}`)
    const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.slug, spec.slug)).limit(1)
    if (exists) {
      /* A product left without sizes by an interrupted run is redone. */
      const [anyVariant] = await db.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.productId, exists.id)).limit(1)
      if (anyVariant) continue
      await db.delete(productImages).where(eq(productImages.productId, exists.id))
      await db.delete(products).where(eq(products.id, exists.id))
    }
    /* A short fingerprint of the slug keeps SKUs unique even when two
       products' names start the same way. */
    let h = 0
    for (const c of spec.slug) h = (h * 31 + c.charCodeAt(0)) >>> 0
    const skuBase = `${spec.slug.replace(/^(mens|womens)-/, '').slice(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, '')}${(h % 1296).toString(36).toUpperCase().padStart(2, '0')}`

    const [product] = await db
      .insert(products)
      .values({
        categoryId,
        slug: spec.slug,
        name: spec.name,
        summary: spec.summary,
        description: spec.description,
        priceCents: spec.priceCents,
        salePriceCents: spec.salePriceCents,
        seoTitle: spec.name,
        seoDescription: spec.summary,
        sizeGuide: spec.sizeGuide,
        isActive: true,
        publishedAt: new Date(Date.now() - newProducts * 3_600_000),
      })
      .returning({ id: products.id })
    newProducts++

    await db.insert(productImages).values([
      { productId: product.id, url: artUrl(spec.slug), alt: spec.name, width: 900, height: 1200, position: 0 },
      {
        productId: product.id,
        url: artUrl(spec.slug, true),
        alt: { en: `${spec.name.en} — back`, el: `${spec.name.el} — πίσω`, ru: `${spec.name.ru} — сзади` },
        width: 900,
        height: 1200,
        position: 1,
      },
    ])

    let position = 0
    for (const color of spec.colors) {
      for (const size of spec.sizes) {
        const [variant] = await db
          .insert(productVariants)
          .values({
            productId: product.id,
            sku: `${skuBase}-${color.hex.slice(1, 4).toUpperCase()}-${size.replace(/\s/g, '').toUpperCase()}`,
            size,
            colorName: color.name,
            colorHex: color.hex,
            position: position++,
            isActive: true,
          })
          .returning({ id: productVariants.id })
        await db.insert(inventory).values({ variantId: variant.id, onHand: color.stock[size] ?? 3, reserved: 0, lowStockThreshold: 3 })
        newVariants++
      }
    }
  }
  return { products: newProducts, variants: newVariants }
}
