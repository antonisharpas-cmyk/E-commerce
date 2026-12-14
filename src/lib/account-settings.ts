/* ============================================================================
 * My account → My details: what a customer can change themselves.
 *
 *   · full name, mobile (must not belong to another account), language
 *   · the delivery address used to pre-fill checkout
 *   · how we may contact them: offers by email (= the newsletter), offers by
 *     SMS, and shop news & greetings by email / SMS (on unless turned off)
 *
 * The email itself changes through a code (lib/auth/account.ts); no two
 * accounts can ever share an email or a mobile number.
 * ========================================================================== */

import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { addresses, users } from '@/db/schema'
import { recordMarketingConsent, updateProfile } from '@/lib/auth/account'
import { splitName } from '@/lib/auth/register-form'
import type { SessionUser } from '@/lib/auth/session'

export type Preferences = {
  offersEmail: 'on' | 'pending' | 'off'
  offersSms: boolean
  newsEmail: boolean
  newsSms: boolean
}

export async function getPreferences(user: SessionUser): Promise<Preferences> {
  const { subscriptionStatus } = await import('@/lib/newsletter')
  const [row] = await db
    .select({ offersSms: users.offersSms, newsEmail: users.newsEmail, newsSms: users.newsSms })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1)
  const status = await subscriptionStatus(user.email)
  return {
    offersEmail: status === 'SUBSCRIBED' ? 'on' : status === 'PENDING' ? 'pending' : 'off',
    offersSms: row?.offersSms ?? false,
    newsEmail: row?.newsEmail ?? true,
    newsSms: row?.newsSms ?? true,
  }
}

export async function updateDetails(userId: string, patch: { fullName?: string; phone?: string; locale?: string }) {
  const changes: { firstName?: string; lastName?: string; phone?: string } = {}
  if (patch.fullName !== undefined) Object.assign(changes, splitName(patch.fullName))
  if (patch.phone !== undefined) changes.phone = patch.phone
  if (Object.keys(changes).length) await updateProfile(userId, changes)
  if (patch.locale) await db.update(users).set({ locale: patch.locale, updatedAt: new Date() }).where(eq(users.id, userId))
}

export async function getAddress(userId: string) {
  const [row] = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), desc(addresses.createdAt))
    .limit(1)
  return row ?? null
}

/** One delivery address per customer, used to pre-fill checkout. */
export async function saveAddress(
  user: SessionUser,
  input: { line1: string; line2?: string | null; city: string; postalCode: string },
) {
  const existing = await getAddress(user.id)
  const values = {
    recipientName: `${user.firstName} ${user.lastName}`.trim() || user.email,
    phone: user.phone,
    line1: input.line1,
    line2: input.line2 || null,
    city: input.city,
    postalCode: input.postalCode,
    country: 'CY',
    isDefault: true,
  }
  if (existing) await db.update(addresses).set(values).where(and(eq(addresses.id, existing.id), eq(addresses.userId, user.id)))
  else await db.insert(addresses).values({ userId: user.id, ...values })
}

export async function deleteAddress(userId: string) {
  await db.delete(addresses).where(eq(addresses.userId, userId))
}

export type PreferenceKey = 'offersEmail' | 'offersSms' | 'newsEmail' | 'newsSms'

/** Turn one channel on or off. Offers are consent: every change is recorded
 *  with the time and the hashed IP. */
export async function setPreference(user: SessionUser, key: PreferenceKey, on: boolean, ipHash: string | null) {
  if (key === 'offersEmail') {
    const { asLocale, subscribe, subscribeVerified, unsubscribeEmail, subscriptionStatus } = await import('@/lib/newsletter')
    if (!on) return unsubscribeEmail(user.email, user.id, ipHash)
    if ((await subscriptionStatus(user.email)) === 'SUBSCRIBED') return
    const [me] = await db.select({ locale: users.locale }).from(users).where(eq(users.id, user.id)).limit(1)
    if (user.emailVerifiedAt) {
      await subscribeVerified({ email: user.email, firstName: user.firstName, locale: asLocale(me?.locale), userId: user.id, source: 'account' })
      await recordMarketingConsent({ email: user.email, userId: user.id, granted: true, source: 'account', ipHash })
    } else {
      /* Address not yet proven (codes switched off at sign-up): the usual
         confirmation email first. subscribe() records the consent. */
      await subscribe({ email: user.email, firstName: user.firstName, locale: asLocale(me?.locale), consent: true, source: 'account', userId: user.id, ipHash })
    }
    return
  }
  await db.update(users).set({ [key]: on, updatedAt: new Date() }).where(eq(users.id, user.id))
  if (key === 'offersSms') {
    await recordMarketingConsent({ email: user.email, userId: user.id, granted: on, source: 'account', ipHash })
  }
}
