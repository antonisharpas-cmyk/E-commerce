/* ============================================================================
 * A signed "form opened at" stamp — bot protection for the sign-up form.
 *
 * The page hands the browser `<time>.<signature>`. On submit the server checks
 * the signature (so it cannot be made up), that at least 3 seconds passed
 * (a script fills the form instantly: too_fast), and that it is not older
 * than 2 hours (form_expired — the page fetches a fresh one).
 * ========================================================================== */

import { sign, verifySigned } from '@/lib/signed'

export const FORM_MIN_SECONDS = 3
export const FORM_MAX_SECONDS = 2 * 60 * 60

export function issueFormToken(now = Date.now()): string {
  const ts = String(now)
  return `${ts}.${sign('form', ts)}`
}

export function checkFormToken(
  token: unknown,
  now = Date.now(),
): 'ok' | 'too_fast' | 'form_expired' {
  if (typeof token !== 'string' || token.length > 100) return 'form_expired'
  const [ts, sig] = token.split('.')
  if (!ts || !/^\d{10,16}$/.test(ts) || !verifySigned('form', ts, sig)) return 'form_expired'
  const age = (now - Number(ts)) / 1000
  if (age < FORM_MIN_SECONDS) return 'too_fast'
  if (age > FORM_MAX_SECONDS) return 'form_expired'
  return 'ok'
}
