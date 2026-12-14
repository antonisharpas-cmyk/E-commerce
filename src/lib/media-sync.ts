/* ============================================================================
 * Point the database at whatever pictures are in /public — without touching
 * anything else. Shared by `npm run media:sync`, `npm run dev`, and the
 * development-only self-heal in src/db/ready.ts.
 *
 * Only URLs this manages are rewritten:
 *   · product images named after their product (/products/<slug>…)
 *   · category tiles (/products/category-…)
 *   · the hero, where it still shows the generated placeholder or /hero/ files
 * A URL the shop owner has set to anything else is left exactly as it is.
 * ========================================================================== */

import { and, asc, eq, isNotNull, like, sql } from 'drizzle-orm'
import type { Db } from '@/db'
import { categories, deliveryOptions, heroBanners, productImages, productVariants, products } from '@/db/schema'
import {
  CATALOGUE_ART,
  artUrl,
  colourArtUrl,
  isDrawn,
  categoryArtUrl,
  heroArtUrl,
  heroVideoUrl,
} from '../../scripts/art-manifest'
import { GENERIC_SUMMARIES, SUMMARY, detailsFor } from '../../scripts/product-details'
import { undashRecord } from './undash'
import { DEMO_PHOTOS, DEMO_PHOTO_PREFIX, demoPhotoUrl, demoPhotosEnabled } from '../../scripts/demo-photos'

/** Returns how many links it changed. Idempotent: a second run changes none. */
export async function syncMedia(db: Db): Promise<number> {
  let changed = 0

  /* --- products: position 0 is the front, 1 the back --- */
  for (const { slug } of CATALOGUE_ART) {
    const [product] = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug))
    if (!product) continue

    const images = await db
      .select({ id: productImages.id, url: productImages.url })
      .from(productImages)
      .where(eq(productImages.productId, product.id))

    for (const image of images) {
      if (!image.url.startsWith(`/products/${slug}`)) continue
      /* Front or back by the file's own name, never by position: the owner
         may have dragged the back photo first, and that order is theirs. */
      const isBack = image.url.startsWith(`/products/${slug}-back`)
      const want = artUrl(slug, isBack)
      if (image.url !== want) {
        await db.update(productImages).set({ url: want }).where(eq(productImages.id, image.id))
        changed++
      }
    }
  }

  changed += await syncDemoPhotos(db)
  changed += await syncProductDetails(db)
  changed += await undashStoredText(db)
  changed += await syncColourways(db)

  /* --- category tiles --- */
  const all = await db
    .select({ id: categories.id, slug: categories.slug, parentId: categories.parentId, imageUrl: categories.imageUrl })
    .from(categories)
  const slugOf = new Map(all.map((c) => [c.id, c.slug]))
  for (const c of all) {
    if (!c.parentId || !c.imageUrl?.startsWith('/products/category-')) continue
    const want = categoryArtUrl(`${slugOf.get(c.parentId)}-${c.slug}`)
    if (c.imageUrl !== want) {
      await db.update(categories).set({ imageUrl: want }).where(eq(categories.id, c.id))
      changed++
    }
  }

  /* --- the hero --- */
  const managed = (url: string | null) => !url || url.startsWith('data:') || url.startsWith('/hero/')
  const banners = await db
    .select()
    .from(heroBanners)
    .where(and(eq(heroBanners.isActive, true), isNotNull(heroBanners.id)))
  for (const b of banners) {
    const next: Partial<typeof heroBanners.$inferInsert> = {}
    const image = heroArtUrl('hero')
    const mobileImage = heroArtUrl('hero-mobile')
    if (image && managed(b.imageUrl) && b.imageUrl !== image) next.imageUrl = image
    if (mobileImage && managed(b.mobileImageUrl) && b.mobileImageUrl !== mobileImage)
      next.mobileImageUrl = mobileImage
    if (managed(b.videoUrl) && b.videoUrl !== heroVideoUrl('hero')) next.videoUrl = heroVideoUrl('hero')
    if (managed(b.mobileVideoUrl) && b.mobileVideoUrl !== heroVideoUrl('hero-mobile'))
      next.mobileVideoUrl = heroVideoUrl('hero-mobile')

    if (Object.keys(next).length) {
      await db.update(heroBanners).set(next).where(eq(heroBanners.id, b.id))
      changed += Object.keys(next).length
    }
  }

  return changed
}

/* ----------------------------------------------------------- colourways --
 * A drawn product gets a front and a back for every colour it comes in, each
 * linked to that colour, so picking "Rust" on the product page shows a rust
 * hoodie. Only rows under /art/<slug>/ are ours to add or remove: a photo the
 * owner has linked to a colour is never touched. Once a photograph of the
 * product arrives the drawings step aside (they would not match it).
 */
async function syncColourways(db: Db): Promise<number> {
  let changed = 0

  for (const { slug } of CATALOGUE_ART) {
    const [product] = await db
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(eq(products.slug, slug))
    if (!product) continue

    const ours = await db
      .select({ id: productImages.id, url: productImages.url, variantId: productImages.variantId })
      .from(productImages)
      .where(and(eq(productImages.productId, product.id), like(productImages.url, `/art/${slug}/%`)))

    if (!isDrawn(slug)) {
      for (const row of ours) {
        await db.delete(productImages).where(eq(productImages.id, row.id))
        changed++
      }
      continue
    }

    /* One representative variant per colour, in the admin's order. */
    const variants = await db
      .select({ id: productVariants.id, hex: productVariants.colorHex, name: productVariants.colorName })
      .from(productVariants)
      .where(eq(productVariants.productId, product.id))
      .orderBy(asc(productVariants.position))
    const colours: { id: string; hex: string; name: Record<string, string> | null }[] = []
    for (const v of variants) {
      if (v.hex && /^#[0-9a-fA-F]{6}$/.test(v.hex) && !colours.some((c) => c.hex.toLowerCase() === v.hex!.toLowerCase())) {
        colours.push({ id: v.id, hex: v.hex, name: v.name })
      }
    }

    /* A colour that has a photo of its own — the owner's, or a demo photo —
       needs no drawing. */
    const photographed = new Set(
      (
        await db
          .select({ variantId: productImages.variantId, url: productImages.url })
          .from(productImages)
          .where(and(eq(productImages.productId, product.id), isNotNull(productImages.variantId)))
      )
        .filter((r) => !r.url.startsWith('/art/'))
        .map((r) => r.variantId),
    )
    const colourHasPhoto = async (hex: string) => {
      if (!photographed.size) return false
      const ids = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(and(eq(productVariants.productId, product.id), sql`lower(${productVariants.colorHex}) = ${hex.toLowerCase()}`))
      return ids.some((v) => photographed.has(v.id))
    }

    const wanted = new Set<string>()
    for (const [i, colour] of colours.entries()) {
      if (await colourHasPhoto(colour.hex)) continue
      for (const back of [false, true]) {
        const url = colourArtUrl(slug, colour.hex, back)
        wanted.add(url)
        const existing = ours.find((r) => r.url === url)
        if (existing) {
          if (existing.variantId !== colour.id) {
            await db.update(productImages).set({ variantId: colour.id }).where(eq(productImages.id, existing.id))
            changed++
          }
          continue
        }
        const alt: Record<string, string> = {}
        for (const [locale, name] of Object.entries(product.name ?? {})) {
          const colourName = colour.name?.[locale] ?? colour.name?.en
          alt[locale] = colourName ? `${name}, ${colourName}` : name
        }
        await db.insert(productImages).values({
          productId: product.id,
          variantId: colour.id,
          url,
          alt,
          width: 900,
          height: 1200,
          /* After the product's own photos, front before back, colour by colour. */
          position: 100 + i * 2 + (back ? 1 : 0),
        })
        changed++
      }
    }

    /* A colour that no longer exists takes its drawings with it. */
    for (const row of ours) {
      if (!wanted.has(row.url)) {
        await db.delete(productImages).where(eq(productImages.id, row.id))
        changed++
      }
    }
  }

  return changed
}

/* ------------------------------------------------------------ demo photos --
 * Real photographs for the demo (scripts/demo-photos.ts), linked to the
 * colour they show. Only rows whose address starts with the Unsplash prefix
 * are ours: added when missing, removed when DEMO_PHOTOS=off or when the
 * manifest no longer lists them. A product that already has a photograph in
 * public/products keeps it and gets none of these.
 */
async function syncDemoPhotos(db: Db): Promise<number> {
  let changed = 0
  const on = demoPhotosEnabled()

  const rows = await db
    .select({ id: productImages.id, productId: productImages.productId, url: productImages.url, variantId: productImages.variantId })
    .from(productImages)
    .where(like(productImages.url, `${DEMO_PHOTO_PREFIX}%`))

  const slugs = on ? Object.keys(DEMO_PHOTOS) : []
  const wanted = new Map<string, { productId: string; variantId: string; url: string; position: number; alt: Record<string, string> }>()

  for (const slug of slugs) {
    if (!isDrawn(slug) && CATALOGUE_ART.some((a) => a.slug === slug)) continue
    const [product] = await db
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(eq(products.slug, slug))
    if (!product) continue
    const variants = await db
      .select({ id: productVariants.id, name: productVariants.colorName })
      .from(productVariants)
      .where(eq(productVariants.productId, product.id))
      .orderBy(asc(productVariants.position))

    for (const [colourName, ids] of Object.entries(DEMO_PHOTOS[slug])) {
      const variant = variants.find((v) => v.name?.en?.toLowerCase() === colourName.toLowerCase())
      if (!variant) continue
      ids.forEach((id, i) => {
        const alt: Record<string, string> = {}
        for (const [locale, name] of Object.entries(product.name ?? {})) {
          const c = variant.name?.[locale] ?? variant.name?.en
          alt[locale] = c ? `${name}, ${c}` : name
        }
        const url = demoPhotoUrl(id)
        wanted.set(`${product.id} ${url}`, { productId: product.id, variantId: variant.id, url, position: 50 + i, alt })
      })
    }
  }

  for (const row of rows) {
    const want = wanted.get(`${row.productId} ${row.url}`)
    if (!want) {
      await db.delete(productImages).where(eq(productImages.id, row.id))
      changed++
    } else {
      if (row.variantId !== want.variantId) {
        await db.update(productImages).set({ variantId: want.variantId }).where(eq(productImages.id, row.id))
        changed++
      }
      wanted.delete(`${row.productId} ${row.url}`)
    }
  }
  for (const w of wanted.values()) {
    await db.insert(productImages).values({ ...w, width: 1200, height: 1600 })
    changed++
  }
  return changed
}

/* ------------------------------------------------------ product details --
 * Fabric, fit and care for the catalogue (scripts/product-details.ts), each
 * filled in only where the product has none — so the owner's own words,
 * once written in the admin, are never replaced.
 */
async function syncProductDetails(db: Db): Promise<number> {
  let changed = 0
  const rows = await db.execute<{
    id: string
    slug: string
    category: string
    department: string | null
    material: string | null
    summary: Record<string, string> | null
    composition: unknown
    fit: unknown
    care: unknown
  }>(sql`
    select p.id, p.slug, c.slug as category, pc.slug as department, p.material, p.summary, p.composition, p.fit, p.care
    from products p join categories c on c.id = p.category_id
    left join categories pc on pc.id = c.parent_id`)
  for (const r of rows.rows) {
    const d = detailsFor(r.slug, r.department, r.category)
    if (!d) continue
    const next: Partial<typeof products.$inferInsert> = {}
    if (!r.material) next.material = d.material
    if (!r.composition) next.composition = d.composition
    if (!r.fit) next.fit = d.fit
    if (!r.care) next.care = d.care
    /* Only a category's shared starter line is replaced, never the owner's. */
    if (SUMMARY[r.slug] && (!r.summary?.en || GENERIC_SUMMARIES.has(r.summary.en))) next.summary = SUMMARY[r.slug]
    if (Object.keys(next).length) {
      await db.update(products).set(next).where(eq(products.id, r.id))
      changed++
    }
  }
  return changed
}

/* ------------------------------------------------------------ no dashes --
 * Text written into the database before the catalogue lost its sentence
 * dashes (descriptions, size guides, fit, care, photo descriptions, the
 * delivery options). Fit, care and fabric are rebuilt from the catalogue's
 * own words; anything else is rewritten by undash(). Only rows that still
 * contain "—" are touched.
 */
async function undashStoredText(db: Db): Promise<number> {
  let changed = 0
  const rows = await db.execute<{
    id: string
    slug: string
    category: string
    department: string | null
    name: Record<string, string>
    summary: Record<string, string> | null
    description: Record<string, string> | null
    size_guide: Record<string, string> | null
    fit: Record<string, string> | null
    care: Record<string, string> | null
    composition: Record<string, string> | null
  }>(sql`
    select p.id, p.slug, c.slug as category, pc.slug as department, p.name, p.summary, p.description,
           p.size_guide, p.fit, p.care, p.composition
    from products p join categories c on c.id = p.category_id
    left join categories pc on pc.id = c.parent_id
    where concat(p.name::text, p.summary::text, p.description::text, p.size_guide::text,
                 p.fit::text, p.care::text, p.composition::text) like '%—%'`)
  for (const r of rows.rows) {
    const d = detailsFor(r.slug, r.department, r.category)
    const has = (v: unknown) => JSON.stringify(v ?? '').includes('—')
    const next: Partial<typeof products.$inferInsert> = {}
    if (has(r.fit)) next.fit = d?.fit ?? undashRecord(r.fit) ?? undefined
    if (has(r.care)) next.care = d?.care ?? undashRecord(r.care) ?? undefined
    if (has(r.composition)) next.composition = d?.composition ?? undashRecord(r.composition) ?? undefined
    for (const key of ['name', 'summary', 'description'] as const) {
      const v = undashRecord(r[key])
      if (v) next[key] = v
    }
    const guide = undashRecord(r.size_guide)
    if (guide) next.sizeGuide = guide
    if (Object.keys(next).length) {
      await db.update(products).set(next).where(eq(products.id, r.id))
      changed++
    }
  }

  const images = await db
    .select({ id: productImages.id, alt: productImages.alt })
    .from(productImages)
    .where(sql`${productImages.alt}::text like '%—%'`)
  for (const i of images) {
    const alt = undashRecord(i.alt)
    if (alt) {
      await db.update(productImages).set({ alt }).where(eq(productImages.id, i.id))
      changed++
    }
  }

  const options = await db
    .select({ id: deliveryOptions.id, name: deliveryOptions.name, description: deliveryOptions.description })
    .from(deliveryOptions)
    .where(sql`concat(${deliveryOptions.name}::text, ${deliveryOptions.description}::text) like '%—%'`)
  for (const o of options) {
    const name = undashRecord(o.name)
    const description = undashRecord(o.description)
    const next: Partial<typeof deliveryOptions.$inferInsert> = {}
    if (name) {
      /* "Collect in store — Larnaca" reads better as a sentence. */
      next.name = Object.fromEntries(
        Object.entries(name).map(([k, v]) => [
          k,
          v
            .replace(/^Collect in store, (.+)$/, 'Collect in store in $1')
            .replace(/^Παραλαβή, Λάρνακα$/, 'Παραλαβή από το κατάστημα στη Λάρνακα')
            .replace(/^Самовывоз, Ларнака$/, 'Самовывоз в Ларнаке'),
        ]),
      )
    }
    if (description) next.description = description
    if (Object.keys(next).length) {
      await db.update(deliveryOptions).set(next).where(eq(deliveryOptions.id, o.id))
      changed++
    }
  }
  return changed
}
