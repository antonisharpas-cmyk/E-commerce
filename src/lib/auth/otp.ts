/* ============================================================================
 * OTP — 6-digit email codes, for: signing up, changing an email address, and
 * a password reset.
 *
 *   · a code lasts 15 minutes and allows 5 wrong tries
 *   · a new code can be asked for every 30 seconds (and 5 per hour per address)
 *   · a new code replaces the old one, which stops working
 *   · the code is stored only as sha256(rowId + code): an admin reading the
 *     table, or a leaked backup, cannot use it, and one precomputed table of
 *     the million possible codes does not crack every row
 *
 * A sign-up's details (with the password already hashed) wait ON the code's
 * row. No customer record exists until the code is confirmed, so an
 * unconfirmed sign-up cannot hold the email address, appear in the admin, or
 * pick up guest orders. The row's id is the `c` the browser carries between
 * the steps, always together with a server signature of it.
 * ========================================================================== */

import { createHash, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db'
import { otpCodes, users } from '@/db/schema'
import type { RegisterInput } from '../validation'

export const OTP_TTL_SECONDS = 15 * 60
export const OTP_MAX_ATTEMPTS = 5
/** No more than this many codes per address per window, so the endpoint cannot
 *  be used to spam somebody's inbox. */
export const OTP_MAX_SENDS_PER_HOUR = 5
/** A new code cannot be requested within this many seconds of the last one. */
export const OTP_RESEND_COOLDOWN_SECONDS = 30

export type OtpPurpose = 'REGISTRATION' | 'PASSWORD_RESET' | 'EMAIL_CHANGE'

export class OtpError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'EMAIL_TAKEN'
      | 'PHONE_TAKEN'
      | 'RATE_LIMITED'
      | 'COOLDOWN'
      | 'NOT_FOUND'
      | 'EXPIRED'
      | 'TOO_MANY_ATTEMPTS'
      | 'INVALID_CODE',
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'OtpError'
  }
}

const hashCode = (rowId: string, code: string) =>
  createHash('sha256').update(`${rowId}:${code}`).digest('hex')

/** Six digits, uniform, from a CSPRNG. Math.random() is not acceptable for
 *  anything that grants access. */
function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

/* -------------------------------------------------------- duplicate checks -- */

/**
 * Business rules 1 and 2. Checked here for a good error message, and enforced
 * again by unique indexes at insert time — two simultaneous registrations
 * cannot both pass this check, so the index is what actually guarantees it.
 */
export async function assertIdentityAvailable(email: string, phone: string) {
  const clashes = await db
    .select({ email: users.email, phone: users.phone })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()} OR ${users.phone} = ${phone}`)
    .limit(2)

  for (const row of clashes) {
    if (row.email.toLowerCase() === email.toLowerCase()) {
      throw new OtpError('This email address is already registered.', 'EMAIL_TAKEN')
    }
  }
  if (clashes.length > 0) {
    throw new OtpError('This phone number is already registered.', 'PHONE_TAKEN')
  }
}

/* ------------------------------------------------------------------ issue --- */

async function assertSendAllowed(email: string, purpose: OtpPurpose) {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000)

  const [recent] = await db
    .select({
      sends: sql<number>`count(*)`.mapWith(Number),
      latest: sql<Date | null>`max(${otpCodes.createdAt})`,
    })
    .from(otpCodes)
    .where(
      and(
        sql`lower(${otpCodes.email}) = ${email.toLowerCase()}`,
        eq(otpCodes.purpose, purpose),
        gt(otpCodes.createdAt, hourAgo),
      ),
    )

  if (recent && recent.sends >= OTP_MAX_SENDS_PER_HOUR) {
    throw new OtpError(
      'Too many verification codes requested. Please try again in an hour.',
      'RATE_LIMITED',
      60 * 60,
    )
  }

  if (recent?.latest) {
    const since = (Date.now() - new Date(recent.latest).getTime()) / 1000
    if (since < OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - since)
      throw new OtpError(
        `Please wait ${wait} second${wait === 1 ? '' : 's'} before requesting another code.`,
        'COOLDOWN',
        wait,
      )
    }
  }
}

/** What a sign-up parks on its code row until the code is confirmed. */
export type PendingRegistration = {
  firstName: string
  lastName: string
  email: string
  phone: string
  passwordHash: string
  /** Ticked "send me offers". Stays a wish until the email is confirmed. */
  marketingConsent: boolean
  address: RegisterInput['address'] | null
  locale: string
}

async function supersede(email: string, purpose: OtpPurpose) {
  /* Only the newest code works — otherwise five requested codes are five
     live chances to guess. */
  await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(
      and(
        sql`lower(${otpCodes.email}) = ${email.toLowerCase()}`,
        eq(otpCodes.purpose, purpose),
        isNull(otpCodes.consumedAt),
      ),
    )
}

/** Retire a row for good: its code stops working and it can no longer be
 *  used to ask for a new one ("Wrong email? Change it", or a resend). */
async function retire(id: string) {
  await db
    .update(otpCodes)
    .set({ consumedAt: new Date(), pendingPayload: null })
    .where(eq(otpCodes.id, id))
}

/**
 * Start (or restart) a sign-up: check the email and phone are free, hash the
 * password, park the details on a new code row and return the code so the
 * caller can email it. The code is never returned to the browser in
 * production and never logged.
 *
 * `previousId` is the sign-up being replaced ("Wrong email? Change it"): its
 * code stops working at once, whichever address it was sent to. The caller
 * has already checked the browser's signature for it.
 */
export async function issueRegistrationOtp(
  input: RegisterInput,
  opts: { previousId?: string | null } = {},
): Promise<{ id: string; code: string; expiresAt: Date }> {
  /* A confirmed account owns the address (and the phone). */
  await assertIdentityAvailable(input.email, input.phone)
  await assertSendAllowed(input.email, 'REGISTRATION')

  if (opts.previousId) await retire(opts.previousId)
  await supersede(input.email, 'REGISTRATION')

  /* The password is hashed before it is parked — a pending sign-up must not
     hold a plaintext password even briefly. */
  const { hashPassword } = await import('./password')
  const passwordHash = await hashPassword(input.password)

  const id = randomUUID()
  const code = generateCode()
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000)
  const pending: PendingRegistration = {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    passwordHash,
    marketingConsent: input.marketingConsent,
    address: input.address ?? null,
    locale: input.locale,
  }

  await db.insert(otpCodes).values({
    id,
    email: input.email,
    purpose: 'REGISTRATION',
    codeHash: hashCode(id, code),
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    pendingPayload: pending,
  })

  return { id, code, expiresAt }
}

/**
 * "Send a new code" — for a sign-up, an email change or a sign-in that needs
 * the address confirmed. The new code replaces the old one, the 5 tries start
 * again, and the 15 minutes start again. Works after the old code expired or
 * was used up by wrong tries; refused within 30 s of the last code
 * (COOLDOWN) and for a row that has since been replaced.
 *
 * Returns the NEW row's id: the browser swaps its `c` for it.
 */
export async function resendOtp(
  id: string,
  purpose: OtpPurpose,
): Promise<{ id: string; code: string; expiresAt: Date; email: string; payload: Record<string, unknown> }> {
  const [row] = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.id, id), eq(otpCodes.purpose, purpose)))
    .limit(1)
  const payload = (row?.pendingPayload as Record<string, unknown> | null) ?? null
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000
  if (!row || !payload || row.createdAt.getTime() < dayAgo) {
    throw new OtpError('That code is no longer valid. Start again.', 'NOT_FOUND')
  }

  /* A newer code for the same address means this one was replaced. */
  const [newer] = await db
    .select({ id: otpCodes.id })
    .from(otpCodes)
    .where(
      and(
        sql`lower(${otpCodes.email}) = ${row.email.toLowerCase()}`,
        eq(otpCodes.purpose, purpose),
        gt(otpCodes.createdAt, row.createdAt),
      ),
    )
    .limit(1)
  if (newer) throw new OtpError('That code is no longer valid. Start again.', 'NOT_FOUND')

  if (purpose === 'REGISTRATION') {
    const p = payload as PendingRegistration
    await assertIdentityAvailable(p.email, p.phone)
  }
  await assertSendAllowed(row.email, purpose)

  const newId = randomUUID()
  const code = generateCode()
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000)
  await retire(row.id)
  await supersede(row.email, purpose)
  await db.insert(otpCodes).values({
    id: newId,
    email: row.email,
    purpose,
    codeHash: hashCode(newId, code),
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    pendingPayload: payload,
  })
  return { id: newId, code, expiresAt, email: row.email, payload }
}

/**
 * A code sent to `email` for a signed-in customer: an address change from My
 * Account (`kind: 'change'`), or confirming an address staff changed, at
 * sign-in (`kind: 'login'`). The customer's id waits on the row.
 */
export async function issueEmailCodeForUser(
  userId: string,
  email: string,
  kind: 'change' | 'login',
): Promise<{ id: string; code: string; expiresAt: Date }> {
  if (kind === 'change') {
    const [clash] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.email}) = ${email.toLowerCase()}`, sql`${users.id} <> ${userId}`))
      .limit(1)
    if (clash) throw new OtpError('This email address is already registered.', 'EMAIL_TAKEN')
  }
  await assertSendAllowed(email, 'EMAIL_CHANGE')

  /* Any earlier code for this customer stops working. */
  await db
    .update(otpCodes)
    .set({ consumedAt: new Date(), pendingPayload: null })
    .where(
      and(
        eq(otpCodes.purpose, 'EMAIL_CHANGE'),
        sql`${otpCodes.pendingPayload} ->> 'userId' = ${userId}`,
        isNull(otpCodes.consumedAt),
      ),
    )

  const id = randomUUID()
  const code = generateCode()
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000)
  await db.insert(otpCodes).values({
    id,
    email,
    purpose: 'EMAIL_CHANGE',
    codeHash: hashCode(id, code),
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    pendingPayload: { userId, kind },
  })
  return { id, code, expiresAt }
}

export async function issuePasswordResetOtp(
  email: string,
): Promise<{ code: string; expiresAt: Date } | null> {
  await assertSendAllowed(email, 'PASSWORD_RESET')

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
    .limit(1)

  /* Deliberately returns null rather than throwing: the caller responds
     identically whether or not the address exists, so the reset form cannot be
     used to enumerate customers. */
  if (!user) return null

  const id = randomUUID()
  const code = generateCode()
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000)

  await supersede(email, 'PASSWORD_RESET')

  await db.insert(otpCodes).values({
    id,
    email,
    purpose: 'PASSWORD_RESET',
    codeHash: hashCode(id, code),
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
  })

  return { code, expiresAt }
}

/* ----------------------------------------------------------------- verify --- */

export type VerifiedOtp = {
  id: string
  email: string
  pendingPayload: Record<string, unknown> | null
}

/**
 * Check a code and consume it. One code, one use.
 *
 * IMPORTANT — why this is not one big transaction:
 *
 * The attempt counter must be incremented when a code is WRONG. If the
 * increment and the rejection lived in the same transaction, throwing would
 * roll the increment back and an attacker would get unlimited guesses. That
 * was a real bug here, caught by the "counts the attempt" test.
 *
 * So the transaction returns a verdict instead of throwing. The write commits,
 * and the error is raised afterwards.
 */
export async function verifyOtp(
  email: string,
  code: string,
  purpose: OtpPurpose,
): Promise<VerifiedOtp> {
  return checkCode({ email }, code, purpose)
}

/** The same check, for the row the browser names by its signed id (`c`). */
export async function verifyOtpById(id: string, code: string, purpose: OtpPurpose): Promise<VerifiedOtp> {
  return checkCode({ id }, code, purpose)
}

async function checkCode(
  by: { email: string } | { id: string },
  code: string,
  purpose: OtpPurpose,
): Promise<VerifiedOtp> {
  type Verdict =
    | { kind: 'ok'; row: VerifiedOtp }
    | { kind: 'not_found' }
    | { kind: 'expired' }
    | { kind: 'too_many' }
    | { kind: 'wrong'; attemptsLeft: number }

  const verdict = await db.transaction(async (tx): Promise<Verdict> => {
    /* Lock the row: two simultaneous submissions of the same code must not
       both succeed, and must not both increment attempts from the same value. */
    const [row] = await tx
      .select()
      .from(otpCodes)
      .where(
        'id' in by
          ? and(eq(otpCodes.id, by.id), eq(otpCodes.purpose, purpose))
          : and(
              sql`lower(${otpCodes.email}) = ${by.email.toLowerCase()}`,
              eq(otpCodes.purpose, purpose),
              isNull(otpCodes.consumedAt),
            ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1)
      .for('update')

    if (!row) return { kind: 'not_found' }
    if (row.consumedAt) {
      /* Used up by wrong tries says so; replaced or already used does not. */
      return row.attempts >= row.maxAttempts ? { kind: 'too_many' } : { kind: 'not_found' }
    }

    if (row.expiresAt.getTime() < Date.now()) {
      /* Left unconsumed, so "Send a new code" still works from it. */
      return { kind: 'expired' }
    }

    if (row.attempts >= row.maxAttempts) {
      /* Burnt — but the details stay on it, so a resend can start over. */
      await tx.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, row.id))
      return { kind: 'too_many' }
    }

    if (!constantTimeEquals(hashCode(row.id, code), row.codeHash)) {
      const attempts = row.attempts + 1
      await tx.update(otpCodes).set({ attempts }).where(eq(otpCodes.id, row.id))
      /* The row is left unconsumed even when the attempts are now spent, so the
         NEXT call hits the `attempts >= maxAttempts` branch above and the person
         is told why the code stopped working — rather than a generic "no longer
         valid" that reads as if we lost their code. That branch burns it. */
      return { kind: 'wrong', attemptsLeft: row.maxAttempts - attempts }
    }

    /* Used. The parked details (a password hash among them) go with it. */
    await tx
      .update(otpCodes)
      .set({ consumedAt: new Date(), pendingPayload: null })
      .where(eq(otpCodes.id, row.id))

    return {
      kind: 'ok',
      row: {
        id: row.id,
        email: row.email,
        pendingPayload: (row.pendingPayload as Record<string, unknown> | null) ?? null,
      },
    }
  })

  /* Committed. Now it is safe to reject. */
  switch (verdict.kind) {
    case 'ok':
      return verdict.row
    case 'not_found':
      throw new OtpError('That code is no longer valid. Request a new one.', 'NOT_FOUND')
    case 'expired':
      throw new OtpError('That code has expired. Request a new one.', 'EXPIRED')
    case 'too_many':
      throw new OtpError('Too many incorrect attempts. Request a new code.', 'TOO_MANY_ATTEMPTS')
    case 'wrong': {
      const left = verdict.attemptsLeft
      throw new OtpError(
        left > 0
          ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.`
          : 'Too many incorrect attempts. Request a new code.',
        left > 0 ? 'INVALID_CODE' : 'TOO_MANY_ATTEMPTS',
      )
    }
  }
}

/** Housekeeping: consumed and long-expired codes have no further use. */
export async function purgeStaleOtps(olderThanHours = 24): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000)
  const rows = await db
    .delete(otpCodes)
    .where(sql`${otpCodes.createdAt} < ${cutoff}`)
    .returning({ id: otpCodes.id })
  return rows.length
}
