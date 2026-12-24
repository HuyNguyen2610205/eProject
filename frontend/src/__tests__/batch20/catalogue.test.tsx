import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import type { Campaign } from '@/types/charity'
import { CampaignsPage } from '@/pages/campaigns/CampaignsPage'

const api = vi.hoisted(() => ({
  campaigns: [] as object[], donations: [], distinctDonors: 8, signedIn: false,
  isLoadingCampaigns: false, isCampaignsError: false, refreshCampaigns: vi.fn(),
}))
vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: api.signedIn }) }))
vi.mock('@/context/DonationModalContext', () => ({ useDonationModal: () => api }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
vi.mock('@/components/causes', () => ({
  CampaignCard: ({ campaign }: { campaign: Campaign }) => <article>{campaign.title}</article>,
  StoryDetailModal: () => null,
}))
const base = { id: '1', slug: 'well', title: 'Well', location: 'Hue', country: 'Vietnam', subtitle: 'A deep well',
  urgency: 'normal', featured: true, status: 'active', category: 'Clean Water', goalAmount: 100, raisedAmount: 90,
  coverImage: '/well.jpg', createdAt: '2026-01-01' }
const school = { ...base, id: '2', slug: 'school', title: 'School', location: 'Hanoi', subtitle: 'New books',
  category: 'Education', urgency: 'critical', goalAmount: 500, raisedAmount: 100, createdAt: '2026-02-01' }
const clinic = { ...base, id: '3', slug: 'clinic', title: 'Clinic', category: 'Healthcare', status: 'paused',
  featured: false, urgency: 'urgent', goalAmount: 1000, raisedAmount: 500, createdAt: school.createdAt }
function Destination() {
  const { pathname, state, search } = useLocation()
  return <output>{JSON.stringify({ pathname, state, search })}</output>
}
function open(rows: object[] = [base, school, clinic]) {
  api.campaigns = rows
  render(<MemoryRouter initialEntries={['/campaigns']}><Routes>
    <Route path="/campaigns" element={<CampaignsPage />} />
    <Route path="*" element={<Destination />} />
  </Routes></MemoryRouter>)
}
const titles = () => screen.getAllByRole('article').map(row => row.textContent)
const sort = (value: string) => fireEvent.change(screen.getByRole('combobox'), { target: { value } })
const click = (text: string) => fireEvent.click(screen.getByText(text))
afterEach(() => {
  cleanup()
  api.isLoadingCampaigns = api.isCampaignsError = api.signedIn = false
  api.refreshCampaigns.mockClear()
})
it('B20-037 Loading hides result cards and empty state until catalogue resolves', () => {
  api.isLoadingCampaigns = true
  open([])
  expect(screen.getByText('Loading campaigns...')).toBeTruthy()
  expect(screen.queryByRole('article')).toBeNull()
  expect(screen.queryByText('empty.reset')).toBeNull()
})
it('B20-038 Failed catalogue fetch offers a separate manual retry', () => {
  api.isCampaignsError = true
  open([])
  expect(api.refreshCampaigns).toHaveBeenCalledOnce()
  click('Try Again')
  expect(api.refreshCampaigns).toHaveBeenCalledTimes(2)
  expect(screen.queryByText('empty.title')).toBeNull()
})
it('B20-039 Newest sort uses numeric id to break ties without reordering source', () => {
  open()
  expect(titles()).toEqual(['School', 'Clinic', 'Well'])
  sort('newest')
  expect(titles()).toEqual(['Clinic', 'School', 'Well'])
  expect(api.campaigns).toEqual([base, school, clinic])
})
it('B20-040 Progress ranks by percentage while goal ranks by target amount', () => {
  open()
  sort('progress')
  expect(titles()).toEqual(['Well', 'Clinic', 'School'])
  sort('goal')
  expect(titles()).toEqual(['Clinic', 'School', 'Well'])
})
it('B20-041 Category and search intersect and reset clears both', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'categories.education (1)' }))
  expect(titles()).toEqual(['School'])
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Hue ' } })
  expect(screen.queryByRole('article')).toBeNull()
  click('empty.reset')
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
  expect(titles()).toEqual(['School', 'Clinic', 'Well'])
})
it('B20-042 Critical spotlight takes precedence over featured and preserves guest destination', () => {
  open()
  click('spotlight.donateCTA')
  expect(JSON.parse(screen.getByRole('status').textContent!)).toMatchObject({
    pathname: '/login', state: { from: { pathname: '/donate', search: '?causeId=2' } },
  })
})
it('B20-043 Signed in spotlight skips paused critical campaign and opens featured checkout', () => {
  api.signedIn = true
  open([{ ...school, status: 'paused' }, base])
  click('spotlight.donateCTA')
  expect(JSON.parse(screen.getByRole('status').textContent!)).toMatchObject({ pathname: '/donate', search: '?causeId=1' })
})
