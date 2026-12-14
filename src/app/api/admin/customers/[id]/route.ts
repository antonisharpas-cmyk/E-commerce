/* POST /api/admin/customers/:id — what staff may do for a customer:
 *
 *   { action: 'change_email', email }  the customer confirms it with a code
 *                                      at their next sign-in
 *   { action: 'send_reset' }           a password-reset code to their inbox
 *   { action: 'sign_out' }             ends every session
 *   { action: 'disable' | 'enable' }
 *
 * Every action is written to the audit log. No action reveals or sets a
 * password. */

import { z } from 'zod'
import { requireAdminApi } from '@/lib/admin'
import { audit } from '@/lib/audit'
import { getCustomer, setCustomerActive } from '@/lib/admin-customers'
import { AccountError, adminChangeCustomerEmail, adminTriggerPasswordReset } from '@/lib/auth/account'
import { OtpError } from '@/lib/auth/otp'
import { revokeAllSessionsForUser } from '@/lib/auth/session'
import { emailSchema } from '@/lib/validation'

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('change_email'), email: emailSchema }),
  z.object({ action: z.literal('send_reset') }),
  z.object({ action: z.literal('sign_out') }),
  z.object({ action: z.literal('disable') }),
  z.object({ action: z.literal('enable') }),
])

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminApi()
  if ('response' in guard) return guard.response
  const { id } = await context.params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ ok: false, error: 'NOT_FOUND' }, 404)
  const customer = await getCustomer(id)
  if (!customer) return json({ ok: false, error: 'NOT_FOUND' }, 404)

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ ok: false, message: 'Enter a valid email address.' }, 422)
  const input = parsed.data

  try {
    switch (input.action) {
      case 'change_email': {
        if (input.email === customer.email.toLowerCase()) return json({ ok: false, message: 'That is already their email.' }, 422)
        await adminChangeCustomerEmail(id, input.email)
        await audit({ actor: guard.user, action: 'customer.email_changed', entity: 'user', entityId: id, diff: { from: customer.email, to: input.email } })
        return json({ ok: true, message: `Email changed to ${input.email}. They confirm it with a code at their next sign-in.` })
      }
      case 'send_reset': {
        const sent = await adminTriggerPasswordReset(id)
        await audit({ actor: guard.user, action: 'customer.password_reset_sent', entity: 'user', entityId: id })
        return json({ ok: Boolean(sent), message: sent ? `A reset code went to ${customer.email}.` : 'Could not send the code right now.' }, sent ? 200 : 502)
      }
      case 'sign_out': {
        const n = await revokeAllSessionsForUser(id)
        await audit({ actor: guard.user, action: 'customer.signed_out', entity: 'user', entityId: id, diff: { sessions: n } })
        return json({ ok: true, message: 'Signed out on every device.' })
      }
      case 'disable':
      case 'enable': {
        await setCustomerActive(id, input.action === 'enable')
        await audit({ actor: guard.user, action: `customer.${input.action}d`, entity: 'user', entityId: id })
        return json({ ok: true, message: input.action === 'enable' ? 'Account enabled.' : 'Account disabled and signed out everywhere.' })
      }
    }
  } catch (err) {
    if (err instanceof AccountError || err instanceof OtpError) {
      const message =
        err.code === 'EMAIL_TAKEN'
          ? 'Another account already uses that email.'
          : err.code === 'COOLDOWN' || err.code === 'RATE_LIMITED'
            ? 'A code was sent a moment ago. Try again in a minute.'
            : err.message
      return json({ ok: false, error: err.code, message }, 409)
    }
    console.error('[admin/customers] action failed', err)
    return json({ ok: false, message: 'Something went wrong.' }, 500)
  }
}
