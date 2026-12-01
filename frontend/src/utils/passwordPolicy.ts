export const PASSWORD_MIN_LENGTH = 8

const COMMON_WEAK_PASSWORDS = new Set([
  'password1!',
  'password123!',
  'p@ssword1',
  'p@ssw0rd!',
  'qwerty123!',
  '12345678!aa',
  'welcome123!',
  'letmein123!',
  'changeme123!',
  'admin123!',
])

export type PasswordPolicyErrorKey =
  | 'required'
  | 'tooShort'
  | 'needLower'
  | 'needUpper'
  | 'needNumber'
  | 'needSpecial'
  | 'tooCommon'

export const AUTH_PASSWORD_ERROR_KEY_MAP: Record<PasswordPolicyErrorKey, string> = {
  required: 'register.validation.passwordRequired',
  tooShort: 'register.validation.passwordTooShort',
  needLower: 'register.validation.passwordNeedLetter',
  needUpper: 'register.validation.passwordNeedUpper',
  needNumber: 'register.validation.passwordNeedNumber',
  needSpecial: 'register.validation.passwordNeedSpecial',
  tooCommon: 'register.validation.passwordTooCommon',
}

export function getAuthPasswordErrorKey(errorKey: PasswordPolicyErrorKey | null): string | null {
  return errorKey ? AUTH_PASSWORD_ERROR_KEY_MAP[errorKey] : null
}

export interface PasswordValidationResult {
  valid: boolean
  errorKey: PasswordPolicyErrorKey | null
  hasMinLength: boolean
  hasLower: boolean
  hasUpper: boolean
  hasDigit: boolean
  hasSpecial: boolean
}

export function validatePasswordPolicy(password: string): PasswordValidationResult {
  const hasMinLength = password.length >= PASSWORD_MIN_LENGTH
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /[0-9]/.test(password)
  const hasSpecial = /[^a-zA-Z0-9]/.test(password)

  let errorKey: PasswordPolicyErrorKey | null = null
  if (!password) {
    errorKey = 'required'
  } else if (!hasMinLength) {
    errorKey = 'tooShort'
  } else if (!hasLower) {
    errorKey = 'needLower'
  } else if (!hasUpper) {
    errorKey = 'needUpper'
  } else if (!hasDigit) {
    errorKey = 'needNumber'
  } else if (!hasSpecial) {
    errorKey = 'needSpecial'
  } else if (COMMON_WEAK_PASSWORDS.has(password.trim().toLowerCase())) {
    errorKey = 'tooCommon'
  }

  return {
    valid: errorKey === null,
    errorKey,
    hasMinLength,
    hasLower,
    hasUpper,
    hasDigit,
    hasSpecial,
  }
}

export function calculatePasswordStrength(password: string): 0 | 1 | 2 | 3 {
  if (!password) return 0
  const check = validatePasswordPolicy(password)
  const metGroups = [check.hasLower, check.hasUpper, check.hasDigit, check.hasSpecial].filter(Boolean).length

  if (!check.hasMinLength || metGroups < 2) return 1
  if (check.valid && password.length >= 10) return 3
  return 2
}
