import { describe, expect, it } from 'vitest'
import type { Cause } from '@/types/donation'
import { resolveCauseFromQuery, resolveNumericCauseId } from '@/donations/campaignResolution'

const sampleCauses: Cause[] = [
  {
    id: 1,
    name: 'Clean Water',
    slug: 'clean-water',
    isActive: true,
    approvalStatus: 'Approved',
    isArchived: false,
    displayOrder: 1,
    totalRaised: 1000,
    totalDonationsCount: 10,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    name: 'Education',
    slug: 'education',
    isActive: true,
    approvalStatus: 'Approved',
    isArchived: false,
    displayOrder: 2,
    totalRaised: 2000,
    totalDonationsCount: 20,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 3,
    name: 'Archived Cause',
    slug: 'archived-cause',
    isActive: true,
    approvalStatus: 'Approved',
    isArchived: true,
    displayOrder: 3,
    totalRaised: 0,
    totalDonationsCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 4,
    name: 'Inactive Cause',
    slug: 'inactive-cause',
    isActive: false,
    approvalStatus: 'Approved',
    isArchived: false,
    displayOrder: 4,
    totalRaised: 0,
    totalDonationsCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 5,
    name: 'Upcoming Cause',
    slug: 'upcoming-cause',
    isActive: true,
    approvalStatus: 'Approved',
    isArchived: false,
    startDate: '2099-01-01T00:00:00Z',
    displayOrder: 5,
    totalRaised: 0,
    totalDonationsCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 6,
    name: 'Expired Cause',
    slug: 'expired-cause',
    isActive: true,
    approvalStatus: 'Approved',
    isArchived: false,
    endDate: '2020-01-01T00:00:00Z',
    displayOrder: 6,
    totalRaised: 0,
    totalDonationsCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
  },
]

describe('resolveCauseFromQuery (B1)', () => {
  it('resolves exact numeric causeId', () => {
    const res = resolveCauseFromQuery(sampleCauses, '2')
    expect(res.error).toBeNull()
    expect(res.cause?.id).toBe(2)
  })

  it('resolves exact slug case-insensitively', () => {
    const res = resolveCauseFromQuery(sampleCauses, 'Education')
    expect(res.error).toBeNull()
    expect(res.cause?.id).toBe(2)
  })

  it('returns not_found and never falls back to another cause when ID is invalid', () => {
    const res = resolveCauseFromQuery(sampleCauses, '99999')
    expect(res.cause).toBeNull()
    expect(res.error).toBe('not_found')
  })

  it('rejects archived, inactive, upcoming, and expired campaigns', () => {
    expect(resolveCauseFromQuery(sampleCauses, '3').error).toBe('archived')
    expect(resolveCauseFromQuery(sampleCauses, '4').error).toBe('inactive')
    expect(resolveCauseFromQuery(sampleCauses, '5').error).toBe('upcoming')
    expect(resolveCauseFromQuery(sampleCauses, '6').error).toBe('expired')
  })
})

describe('resolveNumericCauseId (B1)', () => {
  it('returns valid causeId or positive numeric id, and null otherwise (never 1)', () => {
    expect(resolveNumericCauseId({ id: 'abc', causeId: 7 })).toBe(7)
    expect(resolveNumericCauseId({ id: '4' })).toBe(4)
    expect(resolveNumericCauseId({ id: 'invalid-slug' })).toBeNull()
    expect(resolveNumericCauseId(null)).toBeNull()
  })
})
