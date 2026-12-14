/* ============================================================================
 * Drawn artwork for one colourway of a product.
 *
 *   GET /art/<slug>/<hex>-front.svg     e.g. /art/mens-boxy-hoodie/9a4f32-front.svg
 *   GET /art/<slug>/<hex>-back.svg
 *
 * Until the shop photographs every colour, the product page and the cards
 * still show the colour the shopper picked: the same garment drawing as
 * public/products/<slug>.svg, in that colour. Drawn on request (a few KB of
 * SVG, no database) and cached for a year — the address changes with the
 * colour, so a cached copy is never wrong.
 *
 * Only products in the art manifest, only six-digit hex colours, only the two
 * views: nothing from the address reaches the drawing except a validated hex.
 * ========================================================================== */

import { CATALOGUE_ART } from '../../../../../scripts/art-manifest'
import { garmentSvg } from '../../../../../scripts/garment-art'

const FILE = /^([0-9a-f]{6})-(front|back)\.svg$/

export async function GET(_request: Request, context: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await context.params
  const item = CATALOGUE_ART.find((a) => a.slug === slug)
  const match = FILE.exec(file)
  if (!item || !match) return new Response('Not found', { status: 404 })

  const hex = `#${match[1]}`
  const svg = garmentSvg(item.kind, [hex, hex], match[2] as 'front' | 'back')
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  })
}
