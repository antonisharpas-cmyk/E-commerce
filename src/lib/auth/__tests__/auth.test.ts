/* ============================================================================
 * Authentication tests — spec section 45.
 *
 * Against real Postgres, because the guarantees being tested (duplicate email,
 * duplicate phone, one-use OTP under concurrent submission) are enforced by
 * unique indexes and row locks, not by TypeScript.
 * ========================================================================== */

import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db, pool } from '@/db'
import { SINGLE_ENGINE_REASON, isSingleEngineDatabase } from '@/db/engine'
import { marketingConsents, otpCodes, sessions, users, wishlists } from '@/db/schema'
import { normalisePhone, registerSchema } from '@/lib/validation'
import {
  OTP_MAX_ATTEMPTS,
  OtpError,
  issuePasswordResetOtp,
  issueEmailCodeForUser,
  issueRegistrationOtp,
  resendOtp,
  verifyOtp,
  verifyOtpById,
} from '../otp'
import {
  AccountError,
  _resetLoginThrottleForTests,
  changePassword,
  adminChangeCustomerEmail,
  completeRegistration,
  completeRegistrationById,
  confirmEmailChange,
  confirmLoginEmail,
  hasMarketingConsent,
  startEmailChange,
  login,
  resetPasswordWithOtp,
  updateProfile,
} from '../account'
import { hashPassword, needsRehash, verifyPassword } from '../password'
import { getUserByToken, revokeAllSessionsForUser } from '../session'

/* Asked once, at collection time, so the skip appears in the report rather
   than the test hanging and taking the whole run's connection with it. */
const SERIALISED = await isSingleEngineDatabase()

const BASE = {
  firstName: 'Elena',
  lastName: 'Georgiou',
  email: 'elena@example.com',
  phone: '+35799123456',
  password: 'correct horse battery 7',
  marketingConsent: false,
  locale: 'en' as const,
}

async function wipe() {
  await db.delete(marketingConsents)
  await db.delete(sessions)
  await db.delete(wishlists)
  await db.delete(otpCodes)
  await db.delete(users)
  _resetLoginThrottleForTests()
}

/** Registers and verifies in one step, returning the session token. */
async function register(overrides: Partial<typeof BASE> = {}) {
  const input = registerSchema.parse({ ...BASE, ...overrides })
  const code = (await issueRegistrationOtp(input)).code!
  return completeRegistration(input.email, code!)
}

beforeEach(wipe)
afterAll(async () => {
  await pool.end()
})

/* ========================================================================== */

describe('phone normalisation', () => {
  it('reduces every spelling of one Cypriot number to the same value', () => {
    const forms = [
      '+357 99 123456',
      '+35799123456',
      '0035799123456',
      '99123456',
      '99 12 34 56',
      '(99) 123-456',
    ]
    const normalised = forms.map(normalisePhone)
    expect(new Set(normalised).size).toBe(1)
    expect(normalised[0]).toBe('+35799123456')
  })

  it('keeps a foreign country code as given', () => {
    expect(normalisePhone('+44 7700 900123')).toBe('+447700900123')
  })

  it('rejects what is not a phone number', () => {
    expect(normalisePhone('')).toBeNull()
    expect(normalisePhone('abc')).toBeNull()
    expect(normalisePhone('12345')).toBeNull()
  })
})

/* ========================================================================== */

describe('password hashing', () => {
  it('never stores the password and verifies correctly', async () => {
    const hash = await hashPassword('correct horse battery 7')
    expect(hash).not.toContain('correct')
    expect(await verifyPassword('correct horse battery 7', hash)).toBe(true)
    expect(await verifyPassword('wrong horse battery', hash)).toBe(false)
  })

  it('produces a different hash each time (salted)', async () => {
    const a = await hashPassword('correct horse battery 7')
    const b = await hashPassword('correct horse battery 7')
    expect(a).not.toBe(b)
  })

  it('treats a malformed stored hash as a failed login, not a crash', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false)
  })

  it('flags a weak-cost hash for upgrade', () => {
    expect(needsRehash('$2a$04$abcdefghijklmnopqrstuv')).toBe(true)
    expect(needsRehash('$2a$12$abcdefghijklmnopqrstuv')).toBe(false)
  })

  it('refuses a password bcrypt would silently truncate', async () => {
    await expect(hashPassword('x'.repeat(100))).rejects.toThrow(/72 bytes/)
  })
})

/* ========================================================================== */

describe('registration requires a verified code', () => {
  it('creates no user until the code is verified', async () => {
    const input = registerSchema.parse(BASE)
    await issueRegistrationOtp(input)

    /* Section 9: the account must not exist yet. */
    const before = await db.select().from(users)
    expect(before).toHaveLength(0)

    const [otp] = await db.select().from(otpCodes)
    expect(otp.purpose).toBe('REGISTRATION')
    /* The code itself must not be readable from the row. */
    expect(otp.codeHash).toHaveLength(64)
  })

  it('creates the user, wishlist and consent record once verified', async () => {
    const { user, token } = await register()

    expect(user.email).toBe('elena@example.com')
    expect(user.emailVerifiedAt).toBeInstanceOf(Date)
    expect(user.role).toBe('CUSTOMER')

    const resolved = await getUserByToken(token)
    expect(resolved?.id).toBe(user.id)

    const lists = await db.select().from(wishlists).where(eq(wishlists.userId, user.id))
    expect(lists).toHaveLength(1)

    const consents = await db.select().from(marketingConsents)
    expect(consents).toHaveLength(1)
    expect(consents[0].granted).toBe(false)
  })

  it('never stores the plaintext password, even on the pending OTP row', async () => {
    const input = registerSchema.parse(BASE)
    await issueRegistrationOtp(input)
    const [otp] = await db.select().from(otpCodes)
    expect(JSON.stringify(otp.pendingPayload)).not.toContain('correct horse battery 7')
  })

  it('records an explicit opt-in when given', async () => {
    await register({ email: 'optin@example.com', phone: '99123457', marketingConsent: true })
    expect(await hasMarketingConsent('optin@example.com')).toBe(true)
  })
})

/* ========================================================================== */

describe('duplicate accounts are refused', () => {
  const pastCooldown = () =>
    db.update(otpCodes).set({ createdAt: new Date(Date.now() - 5 * 60_000) })

  it('says email_taken for an email that already has an account', async () => {
    await register()
    await pastCooldown()
    await expect(
      issueRegistrationOtp(registerSchema.parse({ ...BASE, phone: '99000001' })),
    ).rejects.toMatchObject({ code: 'EMAIL_TAKEN' })
    expect(await db.select().from(users)).toHaveLength(1)
  })

  it('treats the same email in different case as the same account', async () => {
    await register()
    await pastCooldown()
    await expect(
      issueRegistrationOtp(registerSchema.parse({ ...BASE, email: 'ELENA@Example.COM', phone: '99000002' })),
    ).rejects.toMatchObject({ code: 'EMAIL_TAKEN' })
    expect(await db.select().from(users)).toHaveLength(1)
  })

  it('refuses a second registration with the same phone in another format', async () => {
    await register()
    await expect(
      issueRegistrationOtp(
        registerSchema.parse({ ...BASE, email: 'other@example.com', phone: '+357 99 12 34 56' }),
      ),
    ).rejects.toMatchObject({ code: 'PHONE_TAKEN' })
  })

  /* Skipped on the embedded development database, which runs one engine and
     would deadlock rather than race — see src/db/engine.ts. */
  it.skipIf(SERIALISED)(`refuses at the database level when two verifications race${
    SERIALISED ? ` — skipped: ${SINGLE_ENGINE_REASON}` : ''
  }`, async () => {
    /* Both registrations pass the availability check because neither account
       exists yet; only the unique index can decide the winner. */
    const a = registerSchema.parse({ ...BASE, email: 'race-a@example.com', phone: '99000010' })
    const b = registerSchema.parse({ ...BASE, email: 'race-b@example.com', phone: '99000010' })

    const codeA = (await issueRegistrationOtp(a)).code
    const codeB = (await issueRegistrationOtp(b)).code

    const results = await Promise.allSettled([
      completeRegistration(a.email, codeA!),
      completeRegistration(b.email, codeB!),
    ])

    const ok = results.filter((r) => r.status === 'fulfilled')
    const failed = results.filter((r) => r.status === 'rejected')

    expect(ok).toHaveLength(1)
    expect(failed).toHaveLength(1)
    expect((failed[0] as PromiseRejectedResult).reason).toBeInstanceOf(AccountError)
    expect((failed[0] as PromiseRejectedResult).reason.code).toBe('PHONE_TAKEN')

    expect(await db.select().from(users)).toHaveLength(1)
  })

  it('refuses changing a phone number to one already registered', async () => {
    const first = await register()
    await register({ email: 'second@example.com', phone: '99000003' })

    await expect(updateProfile(first.user.id, { phone: '+35799000003' })).rejects.toMatchObject({
      code: 'PHONE_TAKEN',
    })
  })
})

/* ========================================================================== */

describe('OTP codes expire and limit attempts', () => {
  it('rejects a wrong code and counts the attempt', async () => {
    const input = registerSchema.parse(BASE)
    await issueRegistrationOtp(input)

    await expect(verifyOtp(input.email, '000000', 'REGISTRATION')).rejects.toBeInstanceOf(OtpError)

    const [row] = await db.select().from(otpCodes)
    expect(row.attempts).toBe(1)
    expect(row.consumedAt).toBeNull()
  })

  it('locks the code after the attempt limit', async () => {
    const input = registerSchema.parse(BASE)
    const code = (await issueRegistrationOtp(input)).code!

    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
      await expect(verifyOtp(input.email, '000000', 'REGISTRATION')).rejects.toBeInstanceOf(OtpError)
    }

    /* Even the correct code is now dead — the attempts are spent. */
    await expect(verifyOtp(input.email, code, 'REGISTRATION')).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    })
  })

  it('rejects an expired code', async () => {
    const input = registerSchema.parse(BASE)
    const code = (await issueRegistrationOtp(input)).code!

    await db.update(otpCodes).set({ expiresAt: new Date(Date.now() - 1000) })

    await expect(verifyOtp(input.email, code, 'REGISTRATION')).rejects.toMatchObject({
      code: 'EXPIRED',
    })
  })

  it('allows a code to be used once only', async () => {
    const input = registerSchema.parse(BASE)
    const code = (await issueRegistrationOtp(input)).code!

    await completeRegistration(input.email, code)

    await expect(completeRegistration(input.email, code)).rejects.toBeInstanceOf(OtpError)
    expect(await db.select().from(users)).toHaveLength(1)
  })

  it('cannot be consumed twice by two simultaneous submissions', async () => {
    const input = registerSchema.parse({ ...BASE, email: 'once@example.com', phone: '99000020' })
    const code = (await issueRegistrationOtp(input)).code!

    const results = await Promise.allSettled([
      completeRegistration(input.email, code),
      completeRegistration(input.email, code),
    ])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(await db.select().from(users)).toHaveLength(1)
  })

  it('invalidates an older code when a new one is issued', async () => {
    const input = registerSchema.parse(BASE)
    const first = await issueRegistrationOtp(input)

    /* Sidestep the resend cooldown — we are testing supersession, not throttling. */
    await db.update(otpCodes).set({ createdAt: new Date(Date.now() - 120_000) })
    const second = await issueRegistrationOtp(input)

    await expect(verifyOtp(input.email, first.code!, 'REGISTRATION')).rejects.toBeInstanceOf(OtpError)
    const ok = await verifyOtp(input.email, second.code!, 'REGISTRATION')
    expect(ok.email).toBe(input.email)
  })

  it('throttles repeated code requests for the same address', async () => {
    const input = registerSchema.parse(BASE)
    await issueRegistrationOtp(input)

    /* Immediately again — the cooldown should bite. */
    await expect(issueRegistrationOtp(input)).rejects.toMatchObject({ code: 'COOLDOWN' })
  })
})

/* ========================================================================== */

describe('sign-up by signed id (the form)', () => {
  it('confirms by row id and signs in', async () => {
    const input = registerSchema.parse(BASE)
    const { id, code } = await issueRegistrationOtp(input)
    const { user, token } = await completeRegistrationById(id, code)
    expect(user.email).toBe(BASE.email)
    expect((await getUserByToken(token))?.id).toBe(user.id)
  })

  it('stores sha256(id + code), never the code', async () => {
    const { id, code } = await issueRegistrationOtp(registerSchema.parse(BASE))
    const [row] = await db.select().from(otpCodes).where(eq(otpCodes.id, id))
    expect(row.codeHash).not.toBe(code)
    expect(row.codeHash).toBe(createHash('sha256').update(`${id}:${code}`).digest('hex'))
  })

  it('wrong code counts; after 5 even the right one says too many', async () => {
    const { id, code } = await issueRegistrationOtp(registerSchema.parse(BASE))
    const wrong = code === '000000' ? '111111' : '000000'
    for (let i = 0; i < OTP_MAX_ATTEMPTS - 1; i++) {
      await expect(verifyOtpById(id, wrong, 'REGISTRATION')).rejects.toMatchObject({ code: 'INVALID_CODE' })
    }
    await expect(verifyOtpById(id, wrong, 'REGISTRATION')).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' })
    await expect(verifyOtpById(id, code, 'REGISTRATION')).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' })
  })

  it('a new code (resend) replaces the old one and resets the tries', async () => {
    const first = await issueRegistrationOtp(registerSchema.parse(BASE))
    await verifyOtpById(first.id, first.code === '000000' ? '111111' : '000000', 'REGISTRATION').catch(() => null)

    /* Within 30 s: refused. */
    await expect(resendOtp(first.id, 'REGISTRATION')).rejects.toMatchObject({ code: 'COOLDOWN' })

    await db.update(otpCodes).set({ createdAt: new Date(Date.now() - 31_000) })
    const second = await resendOtp(first.id, 'REGISTRATION')
    expect(second.id).not.toBe(first.id)

    await expect(verifyOtpById(first.id, first.code, 'REGISTRATION')).rejects.toBeInstanceOf(OtpError)
    const [row] = await db.select().from(otpCodes).where(eq(otpCodes.id, second.id))
    expect(row.attempts).toBe(0)
    const { user } = await completeRegistrationById(second.id, second.code)
    expect(user.email).toBe(BASE.email)
  })

  it('resend works after the code expired', async () => {
    const first = await issueRegistrationOtp(registerSchema.parse(BASE))
    await db.update(otpCodes).set({ expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 16 * 60_000) })
    await expect(verifyOtpById(first.id, first.code, 'REGISTRATION')).rejects.toMatchObject({ code: 'EXPIRED' })
    const again = await resendOtp(first.id, 'REGISTRATION')
    await expect(completeRegistrationById(again.id, again.code)).resolves.toBeTruthy()
  })

  it('"Wrong email? Change it": the old code stops working, the new address gets one', async () => {
    const first = await issueRegistrationOtp(registerSchema.parse({ ...BASE, email: 'typo@exmaple.com' }))
    const second = await issueRegistrationOtp(registerSchema.parse(BASE), { previousId: first.id })

    await expect(verifyOtpById(first.id, first.code, 'REGISTRATION')).rejects.toBeInstanceOf(OtpError)
    /* …and cannot be revived with a resend either. */
    await db.update(otpCodes).set({ createdAt: new Date(Date.now() - 60_000) })
    await expect(resendOtp(first.id, 'REGISTRATION')).rejects.toMatchObject({ code: 'NOT_FOUND' })

    const { user } = await completeRegistrationById(second.id, second.code)
    expect(user.email).toBe(BASE.email)
  })

  it('records consent with the time and a hashed IP once confirmed', async () => {
    const input = registerSchema.parse({ ...BASE, marketingConsent: true })
    const { id, code } = await issueRegistrationOtp(input)
    /* Before the code: nothing recorded. */
    expect(await db.select().from(marketingConsents)).toHaveLength(0)
    await completeRegistrationById(id, code, { ip: '203.0.113.9' })
    const [consent] = await db.select().from(marketingConsents)
    expect(consent.granted).toBe(true)
    expect(consent.ipHash).toHaveLength(64)
    expect(consent.ipHash).not.toContain('203.0.113.9')
  })
})

/* ========================================================================== */

describe('email change', () => {
  const pastCooldown = () =>
    db.update(otpCodes).set({ createdAt: new Date(Date.now() - 5 * 60_000) })

  it('keeps the current email until the code to the new one is entered', async () => {
    const { user } = await register()
    const started = await startEmailChange(user.id, 'New@Example.com', BASE.password)
    let [row] = await db.select().from(users).where(eq(users.id, user.id))
    expect(row.email).toBe(BASE.email)
    expect(row.pendingEmail).toBe('new@example.com')

    await confirmEmailChange(user.id, started.id, started.code)
    ;[row] = await db.select().from(users).where(eq(users.id, user.id))
    expect(row.email).toBe('new@example.com')
    expect(row.pendingEmail).toBeNull()
  })

  it('needs the current password, and refuses an address with an account', async () => {
    const { user } = await register()
    await register({ email: 'taken@example.com', phone: '99000031' })
    await pastCooldown()
    await expect(startEmailChange(user.id, 'x@example.com', 'wrong password 1')).rejects.toMatchObject({
      code: 'WRONG_PASSWORD',
    })
    await expect(startEmailChange(user.id, 'taken@example.com', BASE.password)).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
    })
  })

  it("another customer's code is useless", async () => {
    const a = await register()
    const b = await register({ email: 'b@example.com', phone: '99000032' })
    const started = await startEmailChange(a.user.id, 'a-new@example.com', BASE.password)
    await expect(confirmEmailChange(b.user.id, started.id, started.code)).rejects.toBeInstanceOf(OtpError)
  })
})

describe('staff changed the email', () => {
  it('signs the customer out and asks for a code at the next sign-in', async () => {
    const { user, token } = await register()
    await adminChangeCustomerEmail(user.id, 'moved@example.com')
    expect(await getUserByToken(token)).toBeNull()

    await expect(login('moved@example.com', BASE.password)).rejects.toMatchObject({ code: 'EMAIL_UNVERIFIED' })

    const { id, code } = await issueEmailCodeForUser(user.id, 'moved@example.com', 'login')
    const signedIn = await confirmLoginEmail(id, code)
    expect(signedIn.user.email).toBe('moved@example.com')

    /* Confirmed: the next sign-in is ordinary. */
    await expect(login('moved@example.com', BASE.password)).resolves.toBeTruthy()
  })
})

/* ========================================================================== */

describe('sign in', () => {
  it('accepts the right password and issues a working session', async () => {
    await register()
    const { user, token } = await login('elena@example.com', 'correct horse battery 7')
    expect(user.email).toBe('elena@example.com')
    expect((await getUserByToken(token))?.id).toBe(user.id)
  })

  it('is case-insensitive on the email', async () => {
    await register()
    const { user } = await login('ELENA@EXAMPLE.COM', 'correct horse battery 7')
    expect(user.email).toBe('elena@example.com')
  })

  it('gives the same message for a wrong password and an unknown address', async () => {
    await register()

    const wrongPassword = await login('elena@example.com', 'nope nope nope').catch((e) => e)
    const unknownEmail = await login('nobody@example.com', 'nope nope nope').catch((e) => e)

    expect(wrongPassword.message).toBe(unknownEmail.message)
    expect(wrongPassword.code).toBe('INVALID_CREDENTIALS')
    expect(unknownEmail.code).toBe('INVALID_CREDENTIALS')
  })

  it('locks out after repeated failures', async () => {
    await register()
    for (let i = 0; i < 8; i++) {
      await login('elena@example.com', 'wrong wrong wrong').catch(() => {})
    }
    await expect(login('elena@example.com', 'correct horse battery 7')).rejects.toMatchObject({
      code: 'LOCKED_OUT',
    })
  })

  it('refuses a disabled account even with the right password', async () => {
    const { user } = await register()
    await db.update(users).set({ isActive: false }).where(eq(users.id, user.id))

    await expect(login('elena@example.com', 'correct horse battery 7')).rejects.toMatchObject({
      code: 'ACCOUNT_DISABLED',
    })
  })

  it('stops a revoked session from resolving', async () => {
    const { user, token } = await register()
    expect(await getUserByToken(token)).not.toBeNull()

    await revokeAllSessionsForUser(user.id)
    expect(await getUserByToken(token)).toBeNull()
  })
})

/* ========================================================================== */

describe('password changes and resets', () => {
  it('requires the current password and signs other devices out', async () => {
    const { user, token } = await register()
    const other = await login('elena@example.com', 'correct horse battery 7')

    await expect(changePassword(user.id, 'wrong', 'a brand new password')).rejects.toMatchObject({
      code: 'WRONG_PASSWORD',
    })

    const { otherSessionsRevoked } = await changePassword(
      user.id,
      'correct horse battery 7',
      'a brand new password',
      token,
    )
    expect(otherSessionsRevoked).toBeGreaterThanOrEqual(1)

    /* The browser that made the change keeps working; the other does not. */
    expect(await getUserByToken(token)).not.toBeNull()
    expect(await getUserByToken(other.token)).toBeNull()

    _resetLoginThrottleForTests()
    await expect(login('elena@example.com', 'a brand new password')).resolves.toBeTruthy()
  })

  it('resets with an OTP and invalidates every old session', async () => {
    const { token } = await register()

    const issued = await issuePasswordResetOtp('elena@example.com')
    expect(issued).not.toBeNull()

    await resetPasswordWithOtp('elena@example.com', issued!.code, 'yet another password')

    expect(await getUserByToken(token)).toBeNull()
    await expect(login('elena@example.com', 'yet another password')).resolves.toBeTruthy()
  })

  it('does not reveal whether an address is registered', async () => {
    /* Returns null rather than throwing, so the route can answer identically
       either way. */
    expect(await issuePasswordResetOtp('nobody@example.com')).toBeNull()
  })
})

/* ========================================================================== */

describe('validation rejects bad input before it reaches the database', () => {
  it('refuses a short password', () => {
    const result = registerSchema.safeParse({ ...BASE, password: 'short' })
    expect(result.success).toBe(false)
  })

  it('refuses a malformed email', () => {
    const result = registerSchema.safeParse({ ...BASE, email: 'not-an-email' })
    expect(result.success).toBe(false)
  })

  it('refuses an unusable phone number', () => {
    const result = registerSchema.safeParse({ ...BASE, phone: '123' })
    expect(result.success).toBe(false)
  })

  it('strips control characters from names', () => {
    const parsed = registerSchema.parse({ ...BASE, firstName: 'El\u0000ena\u001F' })
    expect(parsed.firstName).toBe('Elena')
  })
})
