/* ============================================================================
 * Small signatures for ids that travel through the browser.
 *
 *   sign('order', orderId)      → the private link to a guest's order
 *   sign('register', otpId)     → the code screen's handle on a registration
 *
 * An id alone opens nothing: whoever holds one must also hold its signature,
 * which only this server can make (HMAC-SHA256 with JWT_SECRET, separated by
 * purpose so a signature for one thing is useless for another).
 * ========================================================================== */

import { createHmac, timingSafeEqual } from 'node:crypto'

function secret(): string {
  const value = process.env.JWT_SECRET
  if (value && value.length >= 16) return value
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set (16+ characters) to sign links.')
  }
  return 'development-only-link-secret'
}

export function sign(purpose: string, id: string): string {
  return createHmac('sha256', secret()).update(`${purpose}:${id}`).digest('base64url').slice(0, 32)
}

export function verifySigned(purpose: string, id: string | null | undefined, sig: string | null | undefined): boolean {
  if (!id || !sig || sig.length > 64) return false
  const expected = Buffer.from(sign(purpose, id))
  const given = Buffer.from(sig)
  return given.length === expected.length && timingSafeEqual(given, expected)
}
