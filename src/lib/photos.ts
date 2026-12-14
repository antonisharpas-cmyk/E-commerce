/* ============================================================================
 * Which photos to show for a colour.
 *
 * A photo is either linked to one colour of the product or shared by all of
 * them. Picking a colour shows that colour's own photos; a colour with none
 * of its own shows the shared ones, so nothing ever goes blank. Used by the
 * product page and the cards, so the two always agree.
 * ========================================================================== */

export function photosForColour<T extends { colorHex: string | null }>(images: T[], hex: string | null): T[] {
  const own = hex ? images.filter((i) => i.colorHex && i.colorHex.toLowerCase() === hex.toLowerCase()) : []
  if (own.length) return own
  const shared = images.filter((i) => !i.colorHex)
  return shared.length ? shared : images
}

/**
 * The colour a product is shown in first — on its card and when its page
 * opens: the first colour (in the admin's order) that has a real photo of its
 * own, so a product with photos for some colours leads with a photo rather
 * than a drawing. With no photos at all, simply the first colour.
 */
export function leadColour(
  images: { url: string; colorHex: string | null }[],
  coloursInOrder: (string | null)[],
): string | null {
  const photographed = new Set(
    images.filter((i) => i.colorHex && !i.url.startsWith('/art/')).map((i) => i.colorHex!.toLowerCase()),
  )
  return coloursInOrder.find((hex) => hex && photographed.has(hex.toLowerCase())) ?? coloursInOrder[0] ?? null
}
