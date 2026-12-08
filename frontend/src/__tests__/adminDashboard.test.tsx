import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { adminService } from '@/services/adminService'
import { donationService } from '@/services/donationService'
import type { Cause } from '@/types/donation'

const ok = <T,>(data: T) => ({ success: true, data, message: '', errors: null })
function campaign(id: number, fields: Partial<Cause> = {}): Cause {
  return { id, name: 'DB campaign ' + id, slug: 'db-' + id, createdAt: '2026-01-01',
    displayOrder: id, totalRaised: 0, totalDonationsCount: 0, fundingGoal: 1234,
    approvalStatus: 'Approved', isActive: true, ...fields }
}

function mockDashboard(causes: Cause[]) {
  const load = vi.spyOn(donationService, 'getAllCauses').mockResolvedValue(ok(causes))
  vi.spyOn(donationService, 'getAllDonations').mockResolvedValue(ok([]))
  vi.spyOn(donationService, 'getAdminStats').mockResolvedValue(ok({
    totalAmountRaised: 0, totalDonationsCount: 0, successfulDonationsCount: 0,
    pendingDonationsCount: 0, failedDonationsCount: 0, causesStats: [],
  }))
  vi.spyOn(adminService, 'getUsers').mockResolvedValue(ok({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 }))
  return load
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>)
}

async function mount(causes: Cause[]) {
  const load = mockDashboard(causes)
  renderDashboard()
  const lifecycle = await screen.findByRole('region', { name: /campaign lifecycle/i })
  expect(load).toHaveBeenCalledWith(true)
  return within(lifecycle)
}

beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('shows an empty dashboard without sample campaign and member rows', async () => {
  const chart = await mount([])
  expect(chart.getByText('0', { exact: true })).toBeTruthy()
  expect(screen.queryByText('Alice Johnson')).toBeNull()
  expect(screen.queryByText('A classroom for every child')).toBeNull()
})

it('shows three active campaigns and a 100 percent active share', async () => {
  const chart = await mount([campaign(1), campaign(2), campaign(3)])
  expect(chart.getByText('3', { exact: true })).toBeTruthy()
  expect(chart.getByText('100%')).toBeTruthy()
  expect(screen.getAllByText(/1,234/).length).toBeGreaterThan(0)
})

it('groups approved active, funded and inactive or unapproved campaigns under the same total', async () => {
  const chart = await mount([campaign(1), campaign(2, { totalRaised: 1234 }),
    campaign(3, { isActive: false, isArchived: true }), campaign(4, { approvalStatus: 'PendingApproval', isActive: false })])
  expect(chart.getByText('4', { exact: true })).toBeTruthy()
  expect(chart.getAllByText('25%')).toHaveLength(2)
  expect(chart.getByText('50%')).toBeTruthy()
})

it('shows an error and retries the failed endpoint before showing totals', async () => {
  const load = mockDashboard([]).mockRejectedValueOnce(new Error('503'))
  renderDashboard()
  const alert = await screen.findByRole('alert')
  expect(screen.queryByRole('region', { name: /campaign lifecycle/i })).toBeNull()
  fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }))
  expect(await screen.findByRole('region', { name: /campaign lifecycle/i })).toBeTruthy()
  expect(load).toHaveBeenCalledTimes(2)
})
