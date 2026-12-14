/* PATCH /api/account/profile { fullName? , phone?, locale? } — My details.
   A mobile number that belongs to another account is refused (phone_taken). */

import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { errorResponse, json, readJson } from '@/lib/auth/code-http'
import { updateDetails } from '@/lib/account-settings'
import { normalisePhone } from '@/lib/validation'
import { clientKey, hit } from '@/lib/rate-limit'

const schema = z.object({
  fullName: z.string().trim().min(1).max(160).optional(),
  phone: z.string().trim().max(32).optional(),
  locale: z.enum(['en', 'el', 'ru']).optional(),
})

export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  if (!hit(`profile:${clientKey(request)}`, 30, 10 * 60).ok) return json({ status: 'error', error: 'too_many_requests' }, 429)

  const parsed = schema.safeParse(await readJson(request))
  if (!parsed.success) return json({ status: 'error', error: 'invalid', fields: { fullName: 'name_required' } }, 422)
  const { fullName, phone, locale } = parsed.data
  let normalised: string | undefined
  if (phone !== undefined) {
    const digits = phone.replace(/\D/g, '')
    normalised = normalisePhone(phone) ?? undefined
    if (!phone) return json({ status: 'error', error: 'invalid', fields: { phone: 'phone_required' } }, 422)
    if (digits.length < 8 || !normalised) return json({ status: 'error', error: 'invalid', fields: { phone: 'phone_invalid' } }, 422)
  }
  try {
    await updateDetails(user.id, { fullName, phone: normalised, locale })
    return json({ status: 'saved' })
  } catch (err) {
    return errorResponse(err, 'api/account/profile')
  }
}
