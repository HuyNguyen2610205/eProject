import { describe, expect, it } from 'vitest'
import {
  isCampaignBeforeStart,
  isCampaignExpired,
  mapCauseToCampaignViewModel,
} from '@/utils/campaignAdapter'
import { Cause } from '@/types/donation'

describe('BIZ-F01/F02 Unified Campaign Adapter', () => {
  it('maps backend Cause with FundingGoal and dates into Campaign ViewModel', () => {
    const futureEnd = new Date(Date.now() + 10 * 86400_000).toISOString()
    const cause: Cause = {
      id: 42,
      name: 'Clean Water For Highlands',
      slug: 'clean-water-highlands',
      description: 'Solar wells',
      imageUrl: 'https://example.com/well.jpg',
      isActive: true,
      isArchived: false,
      fundingGoal: 85000,
      startDate: new Date(Date.now() - 2 * 86400_000).toISOString(),
      endDate: futureEnd,
      approvalStatus: 'Approved',
      displayOrder: 1,
      totalRaised: 12500,
      totalDonationsCount: 15,
      createdAt: new Date().toISOString(),
    }

    const vm = mapCauseToCampaignViewModel(cause)
    expect(vm.id).toBe('42')
    expect(vm.causeId).toBe(42)
    expect(vm.slug).toBe('clean-water-highlands')
    expect(vm.goalAmount).toBe(85000)
    expect(vm.raisedAmount).toBe(12500)
    expect(vm.donorsCount).toBe(15)
    expect(vm.status).toBe('active')
    expect(vm.daysLeft).toBeGreaterThanOrEqual(9)
  })

  it('detects before-start and expired campaign dates accurately', () => {
    const tomorrow = new Date(Date.now() + 2 * 86400_000).toISOString()
    const yesterday = new Date(Date.now() - 2 * 86400_000).toISOString()

    expect(isCampaignBeforeStart(tomorrow)).toBe(true)
    expect(isCampaignBeforeStart(yesterday)).toBe(false)
    expect(isCampaignExpired(yesterday)).toBe(true)
    expect(isCampaignExpired(tomorrow)).toBe(false)
  })
})
