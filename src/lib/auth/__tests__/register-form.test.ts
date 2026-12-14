/* The sign-up form's rules (shared by browser and server) and the signed
   form-opened stamp. No database. */

import { describe, expect, it } from 'vitest'
import { safeNext, splitName, validateRegistration } from '../register-form'
import { checkFormToken, issueFormToken } from '../form-token'

const GOOD = {
  fullName: 'Maria Georgiou',
  email: 'Maria@Example.com ',
  phone: '99 123456',
  password: 'abcdefg1',
  confirmPassword: 'abcdefg1',
  marketingConsent: false,
  acceptTerms: true,
}

describe('registration form rules', () => {
  it('accepts a good form and cleans it', () => {
    const { errors, clean } = validateRegistration(GOOD)
    expect(errors).toEqual({})
    expect(clean).toMatchObject({ firstName: 'Maria', lastName: 'Georgiou', email: 'maria@example.com', phone: '+35799123456' })
  })

  it('puts each error on its own field', () => {
    const { errors, clean } = validateRegistration({
      fullName: ' ',
      email: 'not-an-email',
      phone: '',
      password: 'short1',
      confirmPassword: 'other',
      acceptTerms: false,
    })
    expect(clean).toBeNull()
    expect(errors).toEqual({
      fullName: 'name_required',
      email: 'email_invalid',
      phone: 'phone_required',
      password: 'password_short',
      confirmPassword: 'password_mismatch',
      acceptTerms: 'terms_required',
    })
  })

  it('needs a letter and a number in the password', () => {
    expect(validateRegistration({ ...GOOD, password: '12345678', confirmPassword: '12345678' }).errors.password).toBe(
      'password_letter_number',
    )
    expect(validateRegistration({ ...GOOD, password: 'abcdefgh', confirmPassword: 'abcdefgh' }).errors.password).toBe(
      'password_letter_number',
    )
    expect(validateRegistration({ ...GOOD, password: 'κωδικός12', confirmPassword: 'κωδικός12' }).errors.password).toBeUndefined()
  })

  it('needs at least 8 digits in the phone', () => {
    expect(validateRegistration({ ...GOOD, phone: '12 34 56' }).errors.phone).toBe('phone_invalid')
  })

  it('splits a full name on the first space', () => {
    expect(splitName('  Anna  Maria   Papadopoulou ')).toEqual({ firstName: 'Anna', lastName: 'Maria Papadopoulou' })
    expect(splitName('Cher')).toEqual({ firstName: 'Cher', lastName: '' })
  })

  it('only returns to our own pages', () => {
    expect(safeNext('/en/checkout')).toBe('/en/checkout')
    expect(safeNext('//evil.example')).toBeNull()
    expect(safeNext('/\\evil.example')).toBeNull()
    expect(safeNext('https://evil.example')).toBeNull()
  })
})

describe('form-opened stamp', () => {
  it('is too fast under 3 seconds, fine after, expired after 2 hours', () => {
    const t0 = 1_800_000_000_000
    const token = issueFormToken(t0)
    expect(checkFormToken(token, t0 + 1000)).toBe('too_fast')
    expect(checkFormToken(token, t0 + 3500)).toBe('ok')
    expect(checkFormToken(token, t0 + 2 * 3600_000 + 1000)).toBe('form_expired')
  })

  it('cannot be forged or edited', () => {
    const token = issueFormToken(1_800_000_000_000)
    const [, sig] = token.split('.')
    expect(checkFormToken(`1700000000000.${sig}`, 1_800_000_010_000)).toBe('form_expired')
    expect(checkFormToken('garbage', Date.now())).toBe('form_expired')
    expect(checkFormToken(undefined, Date.now())).toBe('form_expired')
  })
})
