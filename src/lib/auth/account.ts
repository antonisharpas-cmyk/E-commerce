/* ============================================================================
 * Account lifecycle: finish a verified registration, sign in, reset a password.
 *
 * Business rules enforced here and in the schema:
 *   1. no duplicate email                 (unique index on lower(email))
 *   2. no duplicate phone                 (unique index on phone)
 *   3. OTP verification required          (registration is only possible from a
 *                                          consumed OTP row's payload)
 *  16. admins never see a password        (nothing returns passwordHash)
 *  17. marketing consent explicitly logged (append-only consent table)
 * ========================================================================== */

import { createHash } from 'node:crypto'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db'
import { addresses, marketingConsents, otpCodes, sessions, users, wishlists } from '@/db/schema'
import { isUniqueViolation } from '../db-errors'
import { fakeVerifyDelay, hashPassword, needsRehash, verifyPassword } from './password'
import { OtpError, verifyOtp, verifyOtpById, type PendingRegistration } from './otp'
import { createSession, revokeAllSessionsForUser, type SessionUser } from './session'

export class AccountError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'EMAIL_TAKEN'
      | 'PHONE_TAKEN'
      | 'INVALID_CREDENTIALS'
      | 'ACCOUNT_DISABLED'
      | 'LOCKED_OUT'
      | 'WRONG_PASSWORD'
      | 'PENDING_PAYLOAD_MISSING'
      | 'EMAIL_UNVERIFIED'
      | 'SAME_EMAIL'
      | 'NO_PENDING_EMAIL',
    readonly retryAfterSeconds?: number,
    /** EMAIL_UNVERIFIED: who signed in, so the caller can send the code. */
    readonly pendingUser?: { id: string; email: string; firstName: string; locale: string },
  ) {
    super(message)
    this.name = 'AccountError'
  }
}

/* ----------------------------------------------------- finish registration -- */

type Meta = { userAgent?: string | null; ip?: string | null }

/** The caller's IP, hashed — kept with a consent as evidence, never raw. */
const ipHashOf = (ip?: string | null) => {
  const last = ip?.split(',').at(-1)?.trim()
  return last ? createHash('sha256').update(last).digest('hex') : null
}

/**
 * The code checks out (by the address it was sent to — tests and older
 * callers). See completeRegistrationById for the form's path.
 */
export async function completeRegistration(email: string, code: string, meta: Meta = {}) {
  const verified = await verifyOtp(email, code, 'REGISTRATION')
  return createAccount(verified.pendingPayload as PendingRegistration | null, meta, { emailConfirmed: true })
}

/** The sign-up form's step 2: the code for sign-up `c`. */
export async function completeRegistrationById(id: string, code: string, meta: Meta = {}) {
  const verified = await verifyOtpById(id, code, 'REGISTRATION')
  return createAccount(verified.pendingPayload as PendingRegistration | null, meta, { emailConfirmed: true })
}

/**
 * Create the customer — after the emailed code, or straight from the form
 * when the admin switched codes off ("New accounts confirm their email with
 * a code").
 *
 * One transaction: customer, address, wishlist, consent record. Then, outside
 * it: earlier guest orders with the same (confirmed) email are linked, the
 * marketing wish becomes a real subscription, and the welcome email is queued.
 */
export async function createAccount(
  pending: PendingRegistration | null,
  meta: Meta = {},
  opts: { emailConfirmed: boolean },
): Promise<{ user: SessionUser; token: string; expiresAt: Date; linkedOrders: number }> {
  if (!pending?.passwordHash) {
    throw new AccountError(
      'That registration could not be completed. Please sign up again.',
      'PENDING_PAYLOAD_MISSING',
    )
  }

  const userId = await db.transaction(async (tx) => {
    /* The unique indexes are the real guard — someone may have registered the
       same address in the ten minutes since the code was issued. We translate
       the constraint violation into a message a person can act on. */
    let created: { id: string }
    try {
      const rows = await tx
        .insert(users)
        .values({
          email: pending.email,
          phone: pending.phone,
          passwordHash: pending.passwordHash,
          firstName: pending.firstName,
          lastName: pending.lastName,
          role: 'CUSTOMER',
          emailVerifiedAt: opts.emailConfirmed ? new Date() : null,
          /* The sign-up tick says "offers by email and SMS". */
          offersSms: pending.marketingConsent === true,
          locale: ['en', 'el', 'ru'].includes(pending.locale) ? pending.locale : 'en',
        })
        .returning({ id: users.id })
      created = rows[0]
    } catch (err) {
      /* The constraint name is on the wrapped driver error, not on Drizzle's
         message — see src/lib/db-errors.ts. */
      if (isUniqueViolation(err, 'users_email_unique')) {
        throw new AccountError('This email address is already registered.', 'EMAIL_TAKEN')
      }
      if (isUniqueViolation(err, 'users_phone_unique')) {
        throw new AccountError('This phone number is already registered.', 'PHONE_TAKEN')
      }
      throw err
    }

    if (pending.address) {
      await tx.insert(addresses).values({
        userId: created.id,
        recipientName: `${pending.firstName} ${pending.lastName}`.trim(),
        phone: pending.phone,
        line1: pending.address.line1,
        line2: pending.address.line2 || null,
        city: pending.address.city,
        postalCode: pending.address.postalCode,
        country: pending.address.country,
        /* First address is the default — there is nothing to compete with. */
        isDefault: true,
      })
    }

    await tx.insert(wishlists).values({ userId: created.id }).onConflictDoNothing()

    /* Rule 17: record the answer either way, so "did they opt in?" has a
       provable answer — with the time (createdAt) and the hashed IP. Only
       now, with the address proven, does a tick become consent (email and
       SMS offers). With codes switched off it is recorded the same way, and
       the newsletter below asks the address to confirm first. */
    await tx.insert(marketingConsents).values({
      email: pending.email,
      userId: created.id,
      granted: pending.marketingConsent,
      source: 'registration',
      ipHash: ipHashOf(meta.ip),
    })

    return created.id
  })

  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  const { token, expiresAt } = await createSession(userId, meta)

  /* Guest orders placed with this address become the customer's — only for
     a proven address, or anyone could claim a stranger's orders by typing
     their email into the sign-up form. */
  let linkedOrders = 0
  if (opts.emailConfirmed) {
    try {
      const { linkGuestOrders } = await import('@/lib/orders')
      linkedOrders = await linkGuestOrders(userId, row.email)
    } catch (err) {
      console.error('[account] guest orders not linked', err)
    }
  }

  /* Ticked "send me offers". With the address proven by the code this is a
     confirmed subscription; without a code the newsletter sends its own
     "confirm your subscription" email first. Unticked adds nothing. A
     mailing-list hiccup never fails a registration. */
  if (pending.marketingConsent === true) {
    try {
      const { subscribe, subscribeVerified, asLocale } = await import('@/lib/newsletter')
      if (opts.emailConfirmed) {
        await subscribeVerified({
          email: row.email,
          firstName: row.firstName,
          locale: asLocale(pending.locale),
          userId,
          source: 'registration',
          /* The account welcome below says it; one welcome, not two. */
          sendWelcome: false,
        })
      } else {
        await subscribe({
          email: row.email,
          firstName: row.firstName,
          locale: asLocale(pending.locale),
          consent: true,
          source: 'registration',
          userId,
          ipHash: ipHashOf(meta.ip),
        })
      }
    } catch (err) {
      console.error('[account] newsletter opt-in not recorded', err)
    }
  }

  /* "Welcome to Atelier" — queued, so it follows the automation's switch
     and shows in Email Activity. Never fails the registration. */
  try {
    const { scheduleWelcome } = await import('@/lib/automations')
    await scheduleWelcome(userId)
  } catch (err) {
    console.error('[account] welcome email not queued', err)
  }

  return {
    user: {
      id: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      role: row.role,
      emailVerifiedAt: row.emailVerifiedAt,
    },
    token,
    expiresAt,
    linkedOrders,
  }
}

/* ------------------------------------------------------------------ login -- */

/* Lockout is per email+window and lives in memory. Good enough to blunt
   credential stuffing on a single instance; a multi-instance deployment should
   move this to Redis, which is noted in the README rather than pretended away. */
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_FAILURES = 8
const failures = new Map<string, { count: number; resetAt: number }>()

function recordFailure(key: string) {
  const now = Date.now()
  const entry = failures.get(key)
  if (!entry || now > entry.resetAt) {
    failures.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS })
    if (failures.size > 10_000) failures.clear()
    return
  }
  entry.count += 1
}

function assertNotLockedOut(key: string) {
  const entry = failures.get(key)
  if (!entry || Date.now() > entry.resetAt) return
  if (entry.count >= LOGIN_MAX_FAILURES) {
    throw new AccountError(
      'Too many failed sign-in attempts. Please try again later or reset your password.',
      'LOCKED_OUT',
      Math.ceil((entry.resetAt - Date.now()) / 1000),
    )
  }
}

function clearFailures(key: string) {
  failures.delete(key)
}

export function _resetLoginThrottleForTests() {
  failures.clear()
}

export async function login(
  email: string,
  password: string,
  meta: { userAgent?: string | null; ip?: string | null } = {},
): Promise<{ user: SessionUser; token: string; expiresAt: Date }> {
  const key = email.toLowerCase()
  assertNotLockedOut(key)

  const [row] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${key}`)
    .limit(1)

  if (!row) {
    /* Spend the same time as a real check so timing does not reveal whether
       the address exists. */
    await fakeVerifyDelay()
    recordFailure(key)
    throw new AccountError('Email or password is incorrect.', 'INVALID_CREDENTIALS')
  }

  const ok = await verifyPassword(password, row.passwordHash)
  if (!ok) {
    recordFailure(key)
    throw new AccountError('Email or password is incorrect.', 'INVALID_CREDENTIALS')
  }

  if (!row.isActive) {
    throw new AccountError(
      'This account has been disabled. Please contact us.',
      'ACCOUNT_DISABLED',
    )
  }

  clearFailures(key)

  /* Staff changed this email in the admin: the right password is not enough
     until the new address is proven. No session yet — the caller sends a
     code (to the address now on the account) and asks for it. */
  if (row.emailUnverified) {
    throw new AccountError(
      'Please confirm your email address to continue.',
      'EMAIL_UNVERIFIED',
      undefined,
      { id: row.id, email: row.email, firstName: row.firstName, locale: row.locale },
    )
  }

  /* Opportunistic upgrade if the stored hash predates the current cost. */
  if (needsRehash(row.passwordHash)) {
    const upgraded = await hashPassword(password)
    await db.update(users).set({ passwordHash: upgraded }).where(eq(users.id, row.id))
  }

  const { token, expiresAt } = await createSession(row.id, meta)
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, row.id))

  return {
    user: {
      id: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      role: row.role,
      emailVerifiedAt: row.emailVerifiedAt,
    },
    token,
    expiresAt,
  }
}

/**
 * Sign-in step 2 for an address staff changed: the code `c` was sent to it.
 * Proves the address, clears the flag, links guest orders, starts a session.
 */
export async function confirmLoginEmail(id: string, code: string, meta: Meta = {}) {
  const verified = await verifyOtpById(id, code, 'EMAIL_CHANGE')
  const payload = verified.pendingPayload as { userId?: string; kind?: string } | null
  if (!payload?.userId || payload.kind !== 'login') {
    throw new OtpError('That code is no longer valid. Start again.', 'NOT_FOUND')
  }
  const [row] = await db
    .update(users)
    .set({ emailUnverified: false, emailVerifiedAt: new Date(), lastLoginAt: new Date(), updatedAt: new Date() })
    .where(and(eq(users.id, payload.userId), sql`lower(${users.email}) = ${verified.email.toLowerCase()}`))
    .returning()
  if (!row || !row.isActive) {
    throw new OtpError('That code is no longer valid. Start again.', 'NOT_FOUND')
  }
  try {
    const { linkGuestOrders } = await import('@/lib/orders')
    await linkGuestOrders(row.id, row.email)
  } catch (err) {
    console.error('[account] guest orders not linked', err)
  }
  const { token, expiresAt } = await createSession(row.id, meta)
  return {
    user: {
      id: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      role: row.role,
      emailVerifiedAt: row.emailVerifiedAt,
    },
    token,
    expiresAt,
  }
}

/* ------------------------------------------------------------ email change -- */

/**
 * My Account → change email, step 1. The current password is asked for, so a
 * borrowed or stolen session cannot move the account to another inbox. The
 * new address waits as pendingEmail; the current one stays in force.
 */
export async function startEmailChange(userId: string, newEmail: string, currentPassword: string) {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!row || !(await verifyPassword(currentPassword, row.passwordHash))) {
    throw new AccountError('Your current password is not correct.', 'WRONG_PASSWORD')
  }
  const email = newEmail.trim().toLowerCase()
  if (email === row.email.toLowerCase()) {
    throw new AccountError('That is already your email address.', 'SAME_EMAIL')
  }
  const { issueEmailCodeForUser } = await import('./otp')
  const issued = await issueEmailCodeForUser(userId, email, 'change')
  await db.update(users).set({ pendingEmail: email, updatedAt: new Date() }).where(eq(users.id, userId))
  return { ...issued, email, firstName: row.firstName, locale: row.locale }
}

/** Step 2: the code sent to the new address. Replaces the email. */
export async function confirmEmailChange(userId: string, id: string, code: string) {
  const verified = await verifyOtpById(id, code, 'EMAIL_CHANGE')
  const payload = verified.pendingPayload as { userId?: string; kind?: string } | null
  if (payload?.userId !== userId || payload.kind !== 'change') {
    throw new OtpError('That code is no longer valid. Start again.', 'NOT_FOUND')
  }
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!row || row.pendingEmail?.toLowerCase() !== verified.email.toLowerCase()) {
    throw new AccountError('There is no email change waiting.', 'NO_PENDING_EMAIL')
  }
  const oldEmail = row.email
  try {
    await db
      .update(users)
      .set({
        email: verified.email.toLowerCase(),
        pendingEmail: null,
        emailUnverified: false,
        emailVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_unique')) {
      throw new AccountError('This email address is already registered.', 'EMAIL_TAKEN')
    }
    throw err
  }
  try {
    const { linkGuestOrders } = await import('@/lib/orders')
    await linkGuestOrders(userId, verified.email)
  } catch (err) {
    console.error('[account] guest orders not linked', err)
  }
  return { email: verified.email.toLowerCase(), oldEmail }
}

/** "Cancel" on a waiting change: the code stops working. */
export async function cancelEmailChange(userId: string) {
  await db.update(users).set({ pendingEmail: null, updatedAt: new Date() }).where(eq(users.id, userId))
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
}

/**
 * Staff changed a customer's email in the admin. The account is marked
 * emailUnverified and signed out everywhere: at the next sign-in the
 * customer confirms the new address with a code before getting in.
 */
export async function adminChangeCustomerEmail(customerId: string, newEmail: string) {
  const email = newEmail.trim().toLowerCase()
  const [clash] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${email}`, sql`${users.id} <> ${customerId}`))
    .limit(1)
  if (clash) throw new AccountError('This email address is already registered.', 'EMAIL_TAKEN')
  await db
    .update(users)
    .set({ email, pendingEmail: null, emailUnverified: true, emailVerifiedAt: null, updatedAt: new Date() })
    .where(eq(users.id, customerId))
  await revokeAllSessionsForUser(customerId)
}

/* --------------------------------------------------------------- passwords -- */

/** The reset code, in the customer's language. */
export async function sendPasswordResetEmail(email: string, code: string, ttlSeconds: number) {
  const [user] = await db
    .select({ firstName: users.firstName, locale: users.locale })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
    .limit(1)
  const { sendTemplate } = await import('../mailer')
  return sendTemplate('auth_password_reset', {
    to: email,
    locale: user?.locale,
    vars: { code, minutes: Math.round(ttlSeconds / 60), customer_name: user?.firstName ?? '' },
  })
}

/** "Your password was changed" — the security notice after any change. */
async function notifyPasswordChanged(userId: string) {
  try {
    const [user] = await db
      .select({ email: users.email, firstName: users.firstName, locale: users.locale })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
    if (!user) return
    const { sendTemplate } = await import('../mailer')
    await sendTemplate('security_password_changed', { to: user.email, locale: user.locale, vars: { customer_name: user.firstName } })
  } catch (err) {
    console.error('[account] password-changed notice not sent', err)
  }
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepToken?: string,
) {
  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  if (!row || !(await verifyPassword(currentPassword, row.passwordHash))) {
    throw new AccountError('Your current password is not correct.', 'WRONG_PASSWORD')
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, userId))

  /* Anyone who had a stolen session loses it. The current browser keeps
     working, so the customer is not logged out of the page they are on. */
  const revoked = await revokeAllSessionsForUser(userId, keepToken)
  await notifyPasswordChanged(userId)
  return { otherSessionsRevoked: revoked }
}

export async function resetPasswordWithOtp(email: string, code: string, newPassword: string) {
  await verifyOtp(email, code, 'PASSWORD_RESET')

  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
    .limit(1)

  if (!row) {
    /* The OTP was valid, so this can only happen if the account was deleted in
       between. Same generic message; no enumeration. */
    throw new OtpError('That code is no longer valid. Request a new one.', 'NOT_FOUND')
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, row.id))

  const revoked = await revokeAllSessionsForUser(row.id)
  clearFailures(email.toLowerCase())
  await notifyPasswordChanged(row.id)
  return { sessionsRevoked: revoked }
}

/* ------------------------------------------------------------------ admin -- */

/**
 * Section 29: an admin may trigger a reset but never see the password. This
 * returns nothing secret — the code goes to the customer's inbox only.
 */
export async function adminTriggerPasswordReset(customerId: string) {
  const [row] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, customerId))
    .limit(1)
  if (!row) return null

  const { issuePasswordResetOtp } = await import('./otp')
  const { OTP_TTL_SECONDS } = await import('./otp')

  const issued = await issuePasswordResetOtp(row.email)
  if (!issued) return null
  await sendPasswordResetEmail(row.email, issued.code, OTP_TTL_SECONDS)
  return { email: row.email }
}

/* ----------------------------------------------------------------- profile -- */

export async function updateProfile(
  userId: string,
  patch: { firstName?: string; lastName?: string; phone?: string },
) {
  if (patch.phone) {
    /* Rule 2 again: changing a phone number must not collide either. */
    const [clash] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.phone, patch.phone), sql`${users.id} <> ${userId}`))
      .limit(1)
    if (clash) {
      throw new AccountError('This phone number is already registered.', 'PHONE_TAKEN')
    }
  }

  try {
    await db.update(users).set(patch).where(eq(users.id, userId))
  } catch (err) {
    if (isUniqueViolation(err, 'users_phone_unique')) {
      throw new AccountError('This phone number is already registered.', 'PHONE_TAKEN')
    }
    throw err
  }
}

export async function listActiveSessions(userId: string) {
  return db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        sql`${sessions.revokedAt} is null`,
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .orderBy(sql`${sessions.createdAt} desc`)
}

/** Record consent given somewhere other than registration (checkout, footer,
 *  account settings). Append-only, so the history is auditable. */
export async function recordMarketingConsent(args: {
  email: string
  userId?: string | null
  granted: boolean
  source: 'registration' | 'checkout' | 'footer' | 'account'
  ipHash?: string | null
}) {
  await db.insert(marketingConsents).values({
    email: args.email,
    userId: args.userId ?? null,
    granted: args.granted,
    source: args.source,
    ipHash: args.ipHash ?? null,
  })
}

/** Latest stated preference for an address. */
export async function hasMarketingConsent(email: string): Promise<boolean> {
  const [row] = await db
    .select({ granted: marketingConsents.granted })
    .from(marketingConsents)
    .where(sql`lower(${marketingConsents.email}) = ${email.toLowerCase()}`)
    .orderBy(sql`${marketingConsents.createdAt} desc`)
    .limit(1)
  return row?.granted ?? false
}
