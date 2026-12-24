import { expect, it } from 'vitest'
import type { Cause } from '@/types/donation'
import { getCampaignStatus } from '@/campaigns/campaignLifecycle'
import { getCauseDonationEligibilityError as refusal, resolveCauseFromQuery } from '@/donations/campaignResolution'
import { isValidCvv, isValidExpiryDate, isValidLuhn } from '@/components/donation/cardValidation'

const legacy: Cause = {
  id: 7, name: 'Water', slug: 'water', displayOrder: 1, isActive: true, approvalStatus: 'Approved',
  createdAt: '2026-01-01', totalRaised: 0, totalDonationsCount: 0,
}
const active: Cause = { ...legacy, status: 'ACTIVE' }

it('B01-015 archive takes precedence over pending approval in old data', () => {
  expect(getCampaignStatus({ ...legacy, isArchived: true, approvalStatus: 'Pending' })).toBe('ARCHIVED')
})
it('B01-016 maps a rejected legacy proposal to draft even with the active flag', () => {
  expect(getCampaignStatus({ ...legacy, approvalStatus: 'Rejected' })).toBe('DRAFT')
})
it('B01-017 maps approved inactive legacy campaigns to paused', () => {
  expect(getCampaignStatus({ ...legacy, isActive: false })).toBe('PAUSED')
})
it('B01-018 a completed lifecycle overrides a stale active flag', () => {
  expect(refusal({ ...active, status: 'COMPLETED' })).toBe('inactive')
})
it('B01-019 refuses hidden campaigns even when active', () => {
  expect(refusal({ ...active, isVisible: false })).toBe('inactive')
})
it('B01-020 unapproved active record cannot be selected through a slug', () => {
  const pending = { ...active, isActive: false, approvalStatus: 'Pending' }
  expect(resolveCauseFromQuery([pending, { ...active, id: 8, slug: 'other' }], 'water'))
    .toEqual({ cause: pending, error: 'unapproved' })
})
it('B01-021 returns no default if all campaigns are hidden or pending', () => {
  expect(resolveCauseFromQuery([{ ...active, isVisible: false }, { ...legacy, id: 8, approvalStatus: 'Pending' }], ' '))
    .toEqual({ cause: null, error: null })
})
it('B01-022 handles SQL start dates at the UTC day change across years', () => {
  const future = { ...legacy, startDate: '2027-01-01T00:00:00' }
  expect(refusal(future, new Date('2026-12-31T23:59:59.999Z'))).toBe('upcoming')
  expect(refusal(future, new Date('2027-01-01T00:00:00Z'))).toBeNull()
})
it('B01-023 accepts mixed separators on a synthetic card', () => {
  expect(isValidLuhn(' 4242-4242 4242-4242 ')).toBe(true)
})
it('B01-024 rejects embedded text instead of silently stripping it', () => {
  expect(isValidLuhn('4242x424242424242')).toBe(false)
})
it('B01-025 rejects an overlong number even if checksum is zero', () => {
  expect(isValidLuhn('00000000000000000')).toBe(false)
})
it('B01-026 accepts compact expiry on leap day', () => {
  expect(isValidExpiryDate('0228', new Date('2028-02-29T12:00Z'))).toBe(true)
})
it('B01-027 keeps the card valid through the last millisecond of its expiry month', () => {
  expect(isValidExpiryDate('02/28', new Date('2028-02-29T23:59:59.999Z'))).toBe(true)
  expect(isValidExpiryDate('02/28', new Date('2028-03-01T00:00:00.000Z'))).toBe(false)
})
it('B01-028 expires the card at the first instant of the next year', () => {
  expect(isValidExpiryDate('12/28', new Date('2028-12-31T23:59:59.999Z'))).toBe(true)
  expect(isValidExpiryDate('12/28', new Date('2029-01-01T00:00Z'))).toBe(false)
})
it('B01-029 preserves leading zeros on trimmed CVVs', () => {
  expect(isValidCvv(' 007 ')).toBe(true)
})
it('B01-030 rejects five-digit CVVs', () => {
  expect(isValidCvv('12345')).toBe(false)
})
