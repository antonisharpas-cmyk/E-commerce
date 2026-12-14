/* GET /api/account/register/token — a fresh signed "form opened at" stamp,
   for a sign-up page left open past its 2 hours (form_expired). */

import { issueFormToken } from '@/lib/auth/form-token'
import { json } from '@/lib/auth/code-http'

export async function GET() {
  return json({ formToken: issueFormToken() })
}
