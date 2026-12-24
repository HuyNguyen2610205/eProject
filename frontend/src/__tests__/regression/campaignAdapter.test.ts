import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isCampaignBeforeStart,
  isCampaignExpired,
  mapCauseToCampaignViewModel,
} from '@/campaigns/campaignAdapter'
import { Cause } from '@/types/donation'

describe('BIZ-F01/F02 Unified Campaign Adapter', () => {
  afterEach(() => { vi.useRealTimers() })

  it('maps backend Cause with FundingGoal and dates into Campaign ViewModel', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-10T00:00:00Z'))
    const futureEnd = '2026-04-20T00:00:00Z'
    const cause: Cause = {
      id: 42,
      name: 'Clean Water For Highlands',
      slug: 'clean-water-highlands',
      description: 'Solar wells',
      imageUrl: 'https://example.com/well.jpg',
      isActive: true,
      isArchived: false,
      fundingGoal: 85000,
      startDate: '2026-04-08T00:00:00Z',
      endDate: futureEnd,
      approvalStatus: 'Approved',
      displayOrder: 1,
      totalRaised: 12500,
      totalDonationsCount: 25,
      distinctDonors: 15,
      createdAt: new Date().toISOString(),
    }

    const vm = mapCauseToCampaignViewModel(cause)
    expect(mapCauseToCampaignViewModel({ ...cause, category: 'Nourishment' }).category).toBe('Child Nutrition')
    expect(mapCauseToCampaignViewModel({ ...cause, category: 'Environment' }).category).toBe('Climate & Agriculture')
    expect(vm.id).toBe('42')
    expect(vm.causeId).toBe(42)
    expect(vm.slug).toBe('clean-water-highlands')
    expect(vm.goalAmount).toBe(85000)
    expect(vm.raisedAmount).toBe(12500)
    expect(vm.donorsCount).toBe(15)
    expect(vm.status).toBe('active')
    expect(vm.daysLeft).toBe(10)
  })

  it('detects before-start and expired campaign dates accurately', () => {
    const day = '2026-04-10'
    const before = new Date('2026-04-09T23:59:59.999Z')
    const start = new Date('2026-04-10T00:00:00Z')
    const end = new Date('2026-04-10T23:59:59.999Z')
    const after = new Date('2026-04-11T00:00:00Z')
    expect(isCampaignBeforeStart(day, before)).toBe(true)
    expect(isCampaignBeforeStart(day, start)).toBe(false)
    expect(isCampaignExpired(day, end)).toBe(false)
    expect(isCampaignExpired(day, after)).toBe(true)
  })
})
