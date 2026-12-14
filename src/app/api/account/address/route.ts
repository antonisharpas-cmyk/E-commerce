/* PUT /api/account/address — save (add or change) the delivery address used
   to pre-fill checkout.  DELETE — remove it. */

import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { json, readJson } from '@/lib/auth/code-http'
import { deleteAddress, saveAddress } from '@/lib/account-settings'

const schema = z.object({
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  /* Cyprus postal codes are four digits. */
  postalCode: z.string().trim().regex(/^\d{4}$/),
})

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  const parsed = schema.safeParse(await readJson(request))
  if (!parsed.success) {
    const fields: Record<string, string> = {}
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] = `address_${String(issue.path[0])}`
    return json({ status: 'error', error: 'invalid', fields }, 422)
  }
  await saveAddress(user, parsed.data)
  return json({ status: 'saved' })
}

export async function DELETE() {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  await deleteAddress(user.id)
  return json({ status: 'deleted' })
}
