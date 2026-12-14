/* ============================================================================
 * The sign-up form's rules — ONE definition, used by the browser (for a quick
 * answer under each field) and by the server (which never trusts the browser).
 *
 * Errors are codes, not sentences: the page translates them (EN / EL / RU),
 * so the same rule reads correctly in every language.
 *
 * Pure: no database, no Node APIs — it is bundled into the browser too.
 * ========================================================================== */

import { normalisePhone } from '@/lib/validation'

export type RegisterFormValues = {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  marketingConsent: boolean
  acceptTerms: boolean
}

export type RegisterField = keyof RegisterFormValues

export type RegisterErrorCode =
  | 'name_required'
  | 'name_too_long'
  | 'email_invalid'
  | 'phone_required'
  | 'phone_invalid'
  | 'password_short'
  | 'password_letter_number'
  | 'password_too_long'
  | 'password_mismatch'
  | 'terms_required'

export const PASSWORD_MIN = 8

/* Simple and strict enough: something@something.tld, no spaces. The real
   proof that an address works is the code we send to it. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Password rule: 8+ characters with at least one letter and one number. */
export function passwordProblem(pw: string): RegisterErrorCode | null {
  if (pw.length < PASSWORD_MIN) return 'password_short'
  if (pw.length > 200) return 'password_too_long'
  if (!/\p{L}/u.test(pw) || !/\d/.test(pw)) return 'password_letter_number'
  return null
}

/** "Maria Georgiou Papadopoulou" → first "Maria", last "Georgiou Papadopoulou". */
export function splitName(full: string): { firstName: string; lastName: string } {
  const clean = full.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').replace(/\s+/g, ' ').trim()
  const space = clean.indexOf(' ')
  return space === -1
    ? { firstName: clean, lastName: '' }
    : { firstName: clean.slice(0, space), lastName: clean.slice(space + 1) }
}

export type CleanRegistration = {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
  marketingConsent: boolean
}

/**
 * Check every field. Returns the cleaned values (email lower-cased, phone in
 * +357… form, name split) when there are no errors.
 */
export function validateRegistration(v: Partial<RegisterFormValues>): {
  errors: Partial<Record<RegisterField, RegisterErrorCode>>
  clean: CleanRegistration | null
} {
  const errors: Partial<Record<RegisterField, RegisterErrorCode>> = {}

  const fullName = String(v.fullName ?? '').trim()
  if (!fullName) errors.fullName = 'name_required'
  else if (fullName.length > 160) errors.fullName = 'name_too_long'
  const { firstName, lastName } = splitName(fullName)
  if (firstName.length > 80 || lastName.length > 80) errors.fullName = 'name_too_long'

  const email = String(v.email ?? '').trim().toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 255) errors.email = 'email_invalid'

  const rawPhone = String(v.phone ?? '').trim()
  const digits = rawPhone.replace(/\D/g, '')
  const phone = rawPhone ? normalisePhone(rawPhone) : null
  if (!rawPhone) errors.phone = 'phone_required'
  else if (digits.length < 8 || !phone) errors.phone = 'phone_invalid'

  const password = String(v.password ?? '')
  const pwProblem = passwordProblem(password)
  if (pwProblem) errors.password = pwProblem
  if (String(v.confirmPassword ?? '') !== password) errors.confirmPassword = 'password_mismatch'

  if (v.acceptTerms !== true) errors.acceptTerms = 'terms_required'

  const ok = Object.keys(errors).length === 0
  return {
    errors,
    clean: ok
      ? { firstName, lastName, email, phone: phone!, password, marketingConsent: v.marketingConsent === true }
      : null,
  }
}

/** Where to go after signing in / up: only our own pages ("/en/checkout"),
 *  never "//elsewhere.com" or "/\\elsewhere.com". */
export function safeNext(next: string | undefined | null): string | null {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) && next.length < 300 ? next : null
}
