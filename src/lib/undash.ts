/* ============================================================================
 * Long dashes (—) out of shop text.
 *
 * The catalogue was first written with sentence dashes ("Relaxed fit — true
 * to size"). The source has been rewritten without them; this brings text
 * that is already in a database into line, once, the same way:
 *   · a short lead-in ("Yes —", "Thanks —") becomes a comma;
 *   · anything longer becomes a full stop and a capital letter;
 *   · a pair around an aside ("Someone — probably you — tried") becomes commas.
 * Only text containing "—" is touched, so running it again changes nothing.
 * ========================================================================== */

const STOPS = ['. ', '? ', '! ', '\n', '(', ': ', '«']

export function undash(text: string): string {
  if (!text.includes('—')) return text
  let s = text
    /* special shapes first */
    .replace(/^(Chest|Στήθος|Грудь), (cm|εκ\.|см) — /, '$1 ($2): ')
    .replace(/(foot length|μήκος πέλματος|длина стопы), (cm|εκ\.|см) — /, '$1 ($2): ')
    .replace(/ — (back|πίσω|сзади|other side|άλλη πλευρά|другая сторона)$/, ' ($1)')
    .replace(/ — ([^—.\n]{1,40}?) — /g, ', $1, ')
  let out = ''
  for (;;) {
    const j = s.indexOf(' — ')
    if (j < 0) break
    const before = s.slice(0, j)
    const start = Math.max(0, ...STOPS.map((m) => (before.lastIndexOf(m) >= 0 ? before.lastIndexOf(m) + m.length : 0)))
    const words = before.slice(start).trim().split(/\s+/).length
    let after = s.slice(j + 3)
    if (words <= 4 || after.startsWith('{')) {
      out += before + ', '
    } else {
      out += before + '. '
      after = after.charAt(0).toUpperCase() + after.slice(1)
    }
    s = after
  }
  return (out + s).replace(/\s*—\s*$/, ':').replace(/—/g, ',')
}

/** Every string of a per-language record, without dashes. Null if nothing changed. */
export function undashRecord(r: Record<string, string> | null | undefined): Record<string, string> | null {
  if (!r) return null
  let changed = false
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(r)) {
    const nv = typeof v === 'string' ? undash(v) : v
    if (nv !== v) changed = true
    out[k] = nv
  }
  return changed ? out : null
}
