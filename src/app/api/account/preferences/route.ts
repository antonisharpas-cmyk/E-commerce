/* PATCH /api/account/preferences { key, on } — one communication choice:
   offersEmail (the newsletter), offersSms, newsEmail, newsSms. */

import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { json, readJson } from '@/lib/auth/code-http'
import { getPreferences, setPreference } from '@/lib/account-settings'
import { clientKey, hit } from '@/lib/rate-limit'

const schema = z.object({ key: z.enum(['offersEmail', 'offersSms', 'newsEmail', 'newsSms']), on: z.boolean() })

export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  if (!hit(`prefs:${clientKey(request)}`, 40, 10 * 60).ok) return json({ status: 'error', error: 'too_many_requests' }, 429)
  const parsed = schema.safeParse(await readJson(request))
  if (!parsed.success) return json({ status: 'error', error: 'generic' }, 422)
  try {
    await setPreference(user, parsed.data.key, parsed.data.on, clientKey(request))
    return json({ status: 'saved', preferences: await getPreferences(user) })
  } catch (err) {
    console.error('[api/account/preferences] failed', err)
    return json({ status: 'error', error: 'generic' }, 500)
  }
}
