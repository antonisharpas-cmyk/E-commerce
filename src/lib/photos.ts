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
