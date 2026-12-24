import { afterEach, expect, it, vi } from 'vitest'
import { generateAdminCsv, downloadAdminCsv } from '@/components/admin/adminCsv'
import { extractRetryAfterSeconds as delay, getRateLimitErrorMessage as message } from '@/utils/rateLimit'
import { calculatePasswordStrength as strength, getAuthPasswordErrorKey, validatePasswordPolicy } from '@/pages/auth/passwordPolicy'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('B01-031 clearing password resets strength and shows required feedback', () => {
  expect(strength('')).toBe(0)
  expect(getAuthPasswordErrorKey(validatePasswordPolicy('').errorKey)).toBe('register.validation.passwordRequired')
})
it('B01-032 accepts exactly eight characters without showing the strongest rating', () => {
  const result = validatePasswordPolicy('Zx3!abcd')
  expect(result.valid).toBe(true)
  expect(getAuthPasswordErrorKey(result.errorKey)).toBeNull()
  expect(strength('Zx3!abcd')).toBe(2)
})
it('B01-033 padded mixed-case common passwords cannot earn maximum strength', () => {
  expect(validatePasswordPolicy(' WeLcome123! ').errorKey).toBe('tooCommon')
  expect(strength(' WeLcome123! ')).toBeLessThan(3)
})
it('B01-034 length alone cannot lift a single-group password above weak', () => {
  expect(strength('abcdefghijklmnop')).toBe(1)
})
it('B01-035 four character groups do not compensate for insufficient length', () => {
  expect(strength('X1!z')).toBe(1)
})
it('B01-036 promotes a compliant password when reaching ten characters', () => {
  expect(strength('J3!abxrtc')).toBe(2)
  expect(strength('J3!abxrtcd')).toBe(3)
})

const response = (headers?: object, status = 429) => ({ isAxiosError: true, response: { status, headers } })
it('B01-037 unrelated upstream errors do not show a throttle warning', () => {
  expect(message(response({ 'Retry-After': '11' }, 503), true)).toBeNull()
})
it('B01-038 ignores non-HTTP exceptions without response metadata', () => {
  expect(delay(new Error('offline'))).toBeNull()
})
it('B01-039 uses first value when a proxy supplies multiple Retry-After values', () => {
  expect(delay(response({ 'Retry-After': [' 15 ', '30'] }))).toBe(15)
})
it('B01-040 avoids zero-second retry loops', () => {
  expect(delay(response({ 'retry-after': 0 }))).toBe(1)
})
it('B01-041 rounds remaining HTTP-date delay up to a full second', () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T00:00:00.900Z'))
  expect(delay(response({ 'retry-after': 'Thu, 01 Jan 2026 00:00:04 GMT' }))).toBe(4)
})
it('B01-042 compensates for a stale HTTP date', () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00Z'))
  expect(delay(response({ 'retry-after': 'Thu, 01 Jan 2026 00:00:00 GMT' }))).toBe(1)
})
it('B01-043 falls back to Vietnamese guidance for invalid delay', () => {
  expect(message(response({ 'retry-after': 'unknown' }), true)).toContain('ít phút')
})
it('B01-044 handles a missing header collection in English', () => {
  expect(message(response(), false)).toContain('few moments')
})

it('B01-045 quotes a formula after whitespace and BOM', () => {
  expect(generateAdminCsv([[' \uFEFF=1+2']])).toBe('"\' \uFEFF=1+2"')
})
it('B01-046 preserves numeric adjustments but protects signed text', () => {
  expect(generateAdminCsv([[-12, '-12', '+12']])).toBe('-12,"\'-12","\'+12"')
})
it('B01-047 protects leading handles without changing email addresses', () => {
  expect(generateAdminCsv([['@name', 'a@example.org']])).toBe('"\'@name","a@example.org"')
})
it('B01-048 protects a leading tab even without a formula', () => {
  expect(generateAdminCsv([['\tcode']])).toBe('"\'\tcode"')
})
it('B01-049 keeps multiline notes in one cell and separates records with CRLF', () => {
  expect(generateAdminCsv([['a\nb'], ['c']])).toBe('"a\nb"\r\n"c"')
})
it('B01-050 exports to the requested filename and releases the temporary URL after click', () => {
  vi.useFakeTimers()
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  downloadAdminCsv('report.csv', [['Tên']])
  expect(click.mock.instances[0]).toMatchObject({ download: 'report.csv', href: 'blob:test' })
  expect(revokeObjectURL).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1000)
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
})
