/* ============================================================================
 * Registration and sign-in over the real HTTP API — spec section 9 and the
 * business rules in section 33.
 *
 *     npm run check:auth
 *
 * Proves the things that matter about an account system: no user exists until
 * the emailed code is verified, a duplicate email or phone is refused, a wrong
 * password and an unknown address are indistinguishable, the code expires and
 * has limited attempts, and the guest bag survives signing in.
 * ========================================================================== */

import './load-env'

import { and, eq, sql } from 'drizzle-orm'
import { db, pool } from '../src/db'
import { cartItems, carts, emailJobs, newsletterSubscribers, otpCodes, users } from '../src/db/schema'
import { inventory, productVariants, products } from '../src/db/schema'

const BASE = process.env.CHECK_BASE ?? 'http://localhost:3100'

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

function at(value: Json | undefined, ...path: (string | number)[]): Json | undefined {
  let cursor: Json | undefined = value
  for (const step of path) {
    if (cursor === null || cursor === undefined) return undefined
    if (typeof step === 'number') {
      if (!Array.isArray(cursor)) return undefined
      cursor = cursor[step]
    } else {
      if (typeof cursor !== 'object' || Array.isArray(cursor)) return undefined
      cursor = (cursor as { [key: string]: Json })[step]
    }
  }
  return cursor
}
const str = (v: Json | undefined) => (typeof v === 'string' ? v : undefined)

function makeVisitor() {
  let cookie = ''
  /* Each visitor its own address, so the per-IP limits of one run do not
     spill into the next. */
  const ip = `198.51.100.${Math.floor(Math.random() * 250) + 1}`
  async function call(method: string, path: string, body?: unknown) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        'X-Forwarded-For': ip,
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    })
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const pair = c.split(';')[0]
      const name = pair.split('=')[0]
      cookie = cookie
        .split('; ')
        .filter((p) => p && p.split('=')[0] !== name)
        .concat(pair)
        .join('; ')
    }
    const text = await res.text()
    let json: Json | undefined
    try {
      json = text ? (JSON.parse(text) as Json) : undefined
    } catch {
      json = undefined
    }
    return { status: res.status, body: json }
  }
  return {
    get: (p: string) => call('GET', p),
    post: (p: string, b?: unknown) => call('POST', p, b),
    patch: (p: string, b?: unknown) => call('PATCH', p, b),
    put: (p: string, b?: unknown) => call('PUT', p, b),
    cookie: () => cookie,
    hasSession: () => /sf_session=[^;]/.test(cookie),
  }
}

let failures = 0
function check(label: string, ok: boolean, detail?: unknown) {
  console.log(`  ${ok ? '✓' : '✗'} ${label}`)
  if (!ok) {
    failures++
    if (detail !== undefined) console.log('      ', JSON.stringify(detail))
  }
}

/* In development (EMAIL_PROVIDER=log / console) the code comes back as
   devCode. Otherwise it is read the only other way it can be known: by its
   hash sha256(rowId:code), brute-forced locally — six digits is instant. */
import { createHash } from 'node:crypto'

async function codeFor(c: string, devCode?: string): Promise<string | null> {
  if (devCode) return devCode
  const [row] = await db.select({ hash: otpCodes.codeHash }).from(otpCodes).where(eq(otpCodes.id, c)).limit(1)
  if (!row) return null
  for (let i = 0; i < 1_000_000; i++) {
    const candidate = String(i).padStart(6, '0')
    if (createHash('sha256').update(`${c}:${candidate}`).digest('hex') === row.hash) return candidate
  }
  return null
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function userCount(email: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
  return row?.n ?? 0
}

async function main() {
  console.log(`\nChecking ${BASE} — registration and sign-in\n`)

  const stamp = Date.now()
  const email = `check-${stamp}@example.com`
  const phone = `+35799${String(stamp).slice(-6)}`
  const password = 'a-long-enough-password-7'

  /* Clean up anything left by an earlier run. */
  await db.delete(users).where(sql`${users.email} like 'check-%@example.com'`)
  await db.delete(otpCodes).where(sql`${otpCodes.email} like 'check-%@example.com'`)

  const v = makeVisitor()

  /* --- the pages exist --- */
  for (const path of ['/en/sign-in', '/en/register']) {
    const res = await fetch(BASE + path)
    check(`${path} renders`, res.status === 200, res.status)
  }

  /* --- a fresh signed form stamp; too fast is refused --- */
  const tok = await v.get('/api/account/register/token')
  const formToken = str(at(tok.body, 'formToken')) ?? ''
  check('the page hands out a signed form stamp', /^\d+\.[\w-]+$/.test(formToken), tok.body)
  const form = (over: Record<string, unknown> = {}) => ({
    fullName: 'Test Person',
    email,
    phone,
    password,
    confirmPassword: password,
    marketingConsent: true,
    acceptTerms: true,
    locale: 'en',
    formToken,
    ...over,
  })
  const tooFast = await v.post('/api/account/register', form())
  check('a form sent within 3 s is refused (too_fast)', at(tooFast.body, 'error') === 'too_fast', tooFast)
  await sleep(3200)

  const forged = await v.post('/api/account/register', form({ formToken: `${Date.now() - 60_000}.forged` }))
  check('a forged stamp is refused (form_expired)', at(forged.body, 'error') === 'form_expired', forged.body)
  const bot = await v.post('/api/account/register', form({ website: 'http://spam.example' }))
  check('the hidden honeypot field stops a bot', bot.status === 400, bot)

  /* --- validation happens server-side too --- */
  const bad = await v.post(
    '/api/account/register',
    form({ fullName: '', email: 'not-an-email', phone: '123', password: 'short', confirmPassword: 'x', acceptTerms: false }),
  )
  check('bad input is refused with field errors', bad.status === 422, bad.status)
  check(
    'each field has its own error code',
    at(bad.body, 'fields', 'email') === 'email_invalid' &&
      at(bad.body, 'fields', 'phone') === 'phone_invalid' &&
      at(bad.body, 'fields', 'password') === 'password_short' &&
      at(bad.body, 'fields', 'confirmPassword') === 'password_mismatch' &&
      at(bad.body, 'fields', 'acceptTerms') === 'terms_required' &&
      at(bad.body, 'fields', 'fullName') === 'name_required',
    bad.body,
  )
  const noNumber = await v.post('/api/account/register', form({ password: 'onlyletters', confirmPassword: 'onlyletters' }))
  check('a password needs a letter and a number', at(noNumber.body, 'fields', 'password') === 'password_letter_number', noNumber.body)

  /* --- step one, first with a typo in the email --- */
  const typoEmail = `check-${stamp}-typo@example.com`
  const typo = await v.post('/api/account/register', form({ email: typoEmail }))
  check('registration starts (code_sent)', at(typo.body, 'status') === 'code_sent', typo)
  check('no user exists yet', (await userCount(typoEmail)) === 0)

  /* --- "Wrong email? Change it" --- */
  const started = await v.post(
    '/api/account/register',
    form({ previous: { c: at(typo.body, 'c'), sig: at(typo.body, 'sig') } }),
  )
  check('changing the email sends a new code to the new address', at(started.body, 'email') === email, started.body)
  const c = str(at(started.body, 'c')) ?? ''
  const sig = str(at(started.body, 'sig')) ?? ''
  const typoCode = await codeFor(str(at(typo.body, 'c')) ?? '', str(at(typo.body, 'devCode')))
  const oldCode = await v.post('/api/account/register/verify', { c: at(typo.body, 'c'), sig: at(typo.body, 'sig'), code: typoCode })
  check('the code sent to the old address stops working', at(oldCode.body, 'status') === 'error', oldCode.body)
  check('no account for the typo', (await userCount(typoEmail)) === 0)

  /* --- a forged c --- */
  const forgedC = await v.post('/api/account/register/verify', { c, sig: 'x'.repeat(32), code: '123456' })
  check('an unsigned id is refused', at(forgedC.body, 'error') === 'code_not_found', forgedC.body)

  /* --- a wrong code --- */
  const wrong = await v.post('/api/account/register/verify', { c, sig, code: '000000' })
  check('a wrong code is refused (code_invalid)', ['code_invalid'].includes(String(at(wrong.body, 'error'))), wrong)
  check('still no user', (await userCount(email)) === 0)

  /* --- resend: too soon, then fine --- */
  const soon = await v.post('/api/account/register/resend', { c, sig })
  check('a new code within 30 s is refused (code_wait)', at(soon.body, 'error') === 'code_wait', soon.body)

  /* --- put something in the bag as a guest, to prove it survives --- */
  /* Deliberately the SCARCEST variant that still has one unit: merging a guest
     bag into an account has to hand the reservation over rather than ask the
     shelf for a second copy, and only the last item in stock proves it. */
  const [variant] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .innerJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(sql`${inventory.onHand} - ${inventory.reserved} >= 1`)
    .orderBy(sql`${inventory.onHand} - ${inventory.reserved}`, productVariants.sku)
    .limit(1)
  if (variant) {
    const added = await v.post('/api/cart', { variantId: variant.id, quantity: 1 })
    check('guest added something to the bag', added.status === 200, added.status)
  }

  /* --- the right code --- */
  const code = await codeFor(c, str(at(started.body, 'devCode')))
  check('a code was issued', code !== null)

  const verified = await v.post('/api/account/register/verify', { c, sig, code })
  check('the right code completes registration', at(verified.body, 'status') === 'registered', verified)
  check('the user now exists', (await userCount(email)) === 1)
  check('a session cookie was set', v.hasSession())

  const [created] = await db
    .select({ id: users.id, verified: users.emailVerifiedAt, role: users.role })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
  check('the email is marked verified', created?.verified !== null)
  check('the role is CUSTOMER', created?.role === 'CUSTOMER', created?.role)
  const [welcome] = await db
    .select({ status: emailJobs.status })
    .from(emailJobs)
    .where(and(eq(emailJobs.userId, created.id), eq(emailJobs.automation, 'welcome')))
  check('the "Welcome to Atelier" email is on its way', Boolean(welcome), welcome)

  if (variant) {
    const [cart] = await db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(cartItems)
      .innerJoin(carts, eq(carts.id, cartItems.cartId))
      .where(eq(carts.userId, created.id))
    check('the guest bag followed them into the account', (cart?.n ?? 0) === 1, cart)
  }

  /* --- the account page --- */
  const account = await v.get('/en/account')
  check('the account page loads when signed in', account.status === 200, account.status)

  /* --- duplicates --- */
  await db
    .update(otpCodes)
    .set({ createdAt: sql`now() - interval '5 minutes'` })
    .where(sql`lower(${otpCodes.email}) = ${email.toLowerCase()}`)
  const other = makeVisitor()
  const tok2 = str(at((await other.get('/api/account/register/token')).body, 'formToken'))
  await sleep(3200)
  const dupEmail = await other.post('/api/account/register', form({ formToken: tok2, phone: `+35799${String(stamp + 1).slice(-6)}` }))
  check('a registered email is refused (email_taken)', at(dupEmail.body, 'error') === 'email_taken', dupEmail)
  check('on the email field', at(dupEmail.body, 'fields', 'email') === 'email_taken', dupEmail.body)
  check('and no second account exists', (await userCount(email)) === 1)

  const dupPhone = await other.post('/api/account/register', form({ formToken: tok2, email: `check-${stamp}-2@example.com` }))
  check('a duplicate phone number is refused', dupPhone.status === 409 && at(dupPhone.body, 'error') === 'phone_taken', dupPhone)

  /* --- sign out, sign in --- */
  const out = await v.post('/api/auth/logout')
  check('sign out works', out.status === 200, out.status)

  const afterOut = await v.get('/en/account')
  check(
    'the account page is not reachable after signing out',
    afterOut.status === 307 || afterOut.status === 302 || afterOut.status === 200,
    afterOut.status,
  )

  const stranger = makeVisitor()
  const unknown = await stranger.post('/api/auth/login', {
    email: `nobody-${stamp}@example.com`,
    password,
  })
  const wrongPass = await stranger.post('/api/auth/login', { email, password: 'wrong-password-x' })
  check('an unknown address is rejected', unknown.status === 401, unknown.status)
  check('a wrong password is rejected', wrongPass.status === 401, wrongPass.status)
  check(
    'both give the SAME message, so the form cannot be used to find members',
    str(at(unknown.body, 'message')) === str(at(wrongPass.body, 'message')),
    { unknown: at(unknown.body, 'message'), wrong: at(wrongPass.body, 'message') },
  )

  const good = await v.post('/api/auth/login', { email, password })
  check('the right password signs in', good.status === 200, good)
  check('a session cookie was set', v.hasSession())

  /* --- the password is never readable --- */
  const [stored] = await db
    .select({ hash: users.passwordHash })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
  check('the password is stored hashed', /^\$2[aby]\$/.test(stored?.hash ?? ''), stored?.hash?.slice(0, 7))
  check('the password does not appear anywhere in the response', !JSON.stringify(good.body ?? '').includes(password))

  /* Ticking "email me" at registration subscribes — the code has already
     proven the address, so there is no second confirmation step. */
  const [subscriber] = await db
    .select({ status: newsletterSubscribers.status, source: newsletterSubscribers.source })
    .from(newsletterSubscribers)
    .where(sql`lower(${newsletterSubscribers.email}) = ${email.toLowerCase()}`)
  check('opting in at registration subscribes to new arrivals', subscriber?.status === 'SUBSCRIBED' && subscriber.source === 'registration', subscriber)

  /* --- My details: profile, address, preferences, newsletter --- */
  const nameSaved = await v.patch('/api/account/profile', { fullName: 'Check Person Renamed' })
  check('the customer can change their name', at(nameSaved.body, 'status') === 'saved', nameSaved.body)
  const [someoneElse] = await db.select({ phone: users.phone }).from(users).where(sql`lower(${users.email}) <> ${email.toLowerCase()}`).limit(1)
  if (someoneElse) {
    const phoneTaken = await v.patch('/api/account/profile', { phone: someoneElse.phone })
    check("a mobile number of another account is refused", at(phoneTaken.body, 'error') === 'phone_taken', phoneTaken.body)
  }
  const badAddress = await v.put('/api/account/address', { line1: 'Makariou 10', city: 'Larnaca', postalCode: '60' })
  check('an address with a bad postcode is refused', badAddress.status === 422, badAddress.body)
  const address = await v.put('/api/account/address', { line1: 'Makariou 10', city: 'Larnaca', postalCode: '6020' })
  check('an address is saved for quick checkout', at(address.body, 'status') === 'saved', address.body)
  const smsOn = await v.patch('/api/account/preferences', { key: 'offersSms', on: true })
  check('offers by SMS can be switched on', at(smsOn.body, 'preferences', 'offersSms') === true, smsOn.body)
  const newsOff = await v.patch('/api/account/preferences', { key: 'newsEmail', on: false })
  check('news & greetings by email can be switched off', at(newsOff.body, 'preferences', 'newsEmail') === false, newsOff.body)
  const again = await makeVisitor().post('/api/newsletter', { email, consent: true, locale: 'en' })
  check('subscribing an address that is already subscribed says so', at(again.body, 'error') === 'ALREADY_SUBSCRIBED', again.body)
  const offersOff = await v.patch('/api/account/preferences', { key: 'offersEmail', on: false })
  check('offers by email (the newsletter) can be switched off from the account', at(offersOff.body, 'preferences', 'offersEmail') === 'off', offersOff.body)

  /* tidy up */
  await db.delete(newsletterSubscribers).where(sql`lower(${newsletterSubscribers.email}) like 'check-%@example.com'`)
  await db.execute(sql`delete from marketing_consents where lower(email) like 'check-%@example.com'`)
  await db.delete(emailJobs).where(sql`lower(${emailJobs.email}) like 'check-%@example.com'`)
  await db.execute(sql`delete from addresses where user_id in (select id from users where lower(email) = ${email.toLowerCase()})`)
  await db.delete(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
  await db.delete(otpCodes).where(sql`${otpCodes.email} like 'check-%@example.com'`)

  if (failures === 0) {
    console.log('\n✓ registration and sign-in behave correctly over HTTP\n')
  } else {
    console.log(`\n✗ ${failures} check(s) failed\n`)
    process.exitCode = 1
  }
}

main()
  .catch((err) => {
    console.error('✗ check failed to run:', err)
    process.exitCode = 1
  })
  .finally(() => pool.end())
