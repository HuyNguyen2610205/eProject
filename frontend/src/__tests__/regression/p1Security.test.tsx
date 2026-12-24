import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getAuthPasswordErrorKey,
  PASSWORD_MIN_LENGTH,
  validatePasswordPolicy,
} from '@/pages/auth/passwordPolicy'
import { isValidCvv, isValidExpiryDate, isValidLuhn } from '@/components/donation/cardValidation'
import { tokenStorage } from '@/services/session/tokenStorage'

describe('P1 Security & Functional Controls', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    tokenStorage.clearTokens()
  })

  it('enforces unified 8-char password policy matching backend rules', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8)
    expect(validatePasswordPolicy('Ab1!abc').errorKey).toBe('tooShort')
    expect(validatePasswordPolicy('alllower1!').errorKey).toBe('needUpper')
    expect(validatePasswordPolicy('ALLUPPER1!').errorKey).toBe('needLower')
    expect(validatePasswordPolicy('NoDigitsHere!').errorKey).toBe('needNumber')
    expect(validatePasswordPolicy('NoSpecialChar1A').errorKey).toBe('needSpecial')
    expect(validatePasswordPolicy('Password123!').errorKey).toBe('tooCommon')
    expect(getAuthPasswordErrorKey('tooShort')).toBe('register.validation.passwordTooShort')

    const ok = validatePasswordPolicy('StrongPass#2026')
    expect(ok.valid).toBe(true)
    expect(ok.errorKey).toBeNull()
  })

  it('validates 16-digit Luhn card numbers, expiry dates, and 3-4 digit CVV', () => {
    const fixedNow = new Date(Date.UTC(2026, 10, 15))
    expect(isValidLuhn('4242 4242 4242 4242')).toBe(true)
    expect(isValidLuhn('4242424242424243')).toBe(false)
    expect(isValidLuhn('424242424242424')).toBe(false)

    expect(isValidExpiryDate('12/29', fixedNow)).toBe(true)
    expect(isValidExpiryDate('10/26', fixedNow)).toBe(false)
    expect(isValidExpiryDate('13/28', fixedNow)).toBe(false)

    expect(isValidCvv('888')).toBe(true)
    expect(isValidCvv('1234')).toBe(true)
    expect(isValidCvv('12')).toBe(false)
    expect(isValidCvv('12a')).toBe(false)
  })

  it('keeps accessToken and csrfToken exclusively in memory and wipes legacy storage keys', () => {
    localStorage.setItem('eproject_access_token', 'legacy-access')
    localStorage.setItem('eproject_refresh_token', 'legacy-refresh')

    tokenStorage.setAccessToken('mem-access-jwt')
    tokenStorage.setCsrfToken('mem-csrf-sig')

    expect(tokenStorage.getAccessToken()).toBe('mem-access-jwt')
    expect(tokenStorage.getCsrfToken()).toBe('mem-csrf-sig')
    expect(localStorage.getItem('mem-access-jwt')).toBeNull()
    expect(sessionStorage.length).toBe(0)

    tokenStorage.clearTokens()
    expect(tokenStorage.getAccessToken()).toBeNull()
    expect(tokenStorage.getCsrfToken()).toBeNull()
    expect(localStorage.getItem('eproject_access_token')).toBeNull()
    expect(localStorage.getItem('eproject_refresh_token')).toBeNull()
  })
})
