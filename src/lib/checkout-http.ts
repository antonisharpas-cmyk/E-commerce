/* Request-side glue for checkout routes: whose bag this is. */

import { getCurrentUser, getOrCreateCartToken, readCartToken } from '@/lib/auth/session'
import { getOrCreateCart } from '@/lib/cart'

export async function currentCart(opts: { create?: boolean } = {}) {
  const user = await getCurrentUser()
  const token = user ? null : opts.create ? await getOrCreateCartToken() : await readCartToken()
  if (!user && !token) return { user, cartId: null }
  const cartId = await getOrCreateCart({ userId: user?.id ?? null, anonymousToken: token })
  return { user, cartId }
}

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
