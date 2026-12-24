import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { DonatePage } from '@/pages/DonatePage'
import { donationService } from '@/services/donationService'
import type { Cause } from '@/types/donation'

vi.mock('@/context/useAuth', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false }),
}))
vi.mock('@/context/DonationModalContext', () => ({
  useDonationModal: () => ({ addDonation: vi.fn(), campaigns: [] }),
}))

const activeCampaign: Cause = {
  id: 25,
  name: 'Open Water Campaign',
  slug: 'open-water-campaign',
  isActive: true,
  approvalStatus: 'Approved',
  displayOrder: 1,
  totalRaised: 0,
  totalDonationsCount: 0,
  createdAt: '2026-01-01',
}

const defaultCampaign: Cause = {
  ...activeCampaign,
  id: 1,
  name: 'Open Education Campaign',
  slug: 'open-education-campaign',
}

function openDonationPage(path: string) {
  render(<MemoryRouter initialEntries={[path]}><DonatePage /></MemoryRouter>)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.spyOn(donationService, 'getAllCauses').mockResolvedValue({
    success: true,
    message: '',
    errors: [],
    data: [defaultCampaign, activeCampaign],
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('blocks a direct donation link for a campaign missing from the public list', async () => {
  openDonationPage('/donate?causeId=17')

  expect(screen.queryByText('Open Water Campaign')).toBeNull()
  expect(await screen.findByRole('heading', { name: 'This donation link is unavailable' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Back to campaigns' }).getAttribute('href')).toBe('/campaigns')
  expect(screen.queryByRole('button', { name: 'Continue to donor details' })).toBeNull()
  expect(screen.queryByText('Open Education Campaign')).toBeNull()
  expect(screen.queryByText('Open Water Campaign')).toBeNull()
})

it.each([
  ['/donate?causeId=25', activeCampaign.name],
  ['/donate', defaultCampaign.name],
])('keeps the donation form available at %s', async (path, campaignName) => {
  openDonationPage(path)

  expect(await screen.findByRole('heading', { name: campaignName })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continue to donor details' })).toBeTruthy()
})
