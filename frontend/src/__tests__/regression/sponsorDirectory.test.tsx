import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { AdminPartnersPage } from '@/pages/content/AdminPartnersPage'
import { PartnersPage } from '@/pages/content/PartnersPage'
import { apiClient } from '@/services/apiClient'

function includesInactive(params: unknown) {
  return typeof params === 'object' && params !== null && 'includeInactive' in params && params.includeInactive === true
}

const ok = (data: unknown[]) => ({ data: { success: true, data } })
const sponsor = { id: 7, name: 'Oak Sponsor', logoUrl: '/oak.png', displayOrder: 1, isActive: true }
const hidden = { ...sponsor, id: 8, name: 'Private Sponsor', isActive: false }
const ngo = { id: 7, name: 'Local NGO', totalProgrammesCount: 1 }

function mount(withAdmin = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter>
    {withAdmin && <AdminPartnersPage />}
    <PartnersPage />
  </MemoryRouter></QueryClientProvider>)
}

beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('keeps Admin and public sponsor caches separate and places NGOs in their own directory', async () => {
  vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
    if (url === '/content/ngos') return ok([ngo])
    return ok(includesInactive(config?.params) ? [sponsor, hidden] : [sponsor])
  })
  mount(true)
  expect(await screen.findByRole('cell', { name: hidden.name })).toBeTruthy()
  const sponsors = screen.getByRole('region', { name: 'Sponsoring partners' })
  expect(await within(sponsors).findByRole('heading', { name: sponsor.name })).toBeTruthy()
  expect(within(sponsors).queryByText(hidden.name)).toBeNull()
  expect(within(sponsors).queryByText(ngo.name)).toBeNull()
  const ngos = screen.getByRole('region', { name: /NGO/ })
  expect(within(ngos).getByText(ngo.name)).toBeTruthy()
  expect(within(ngos).queryByText(sponsor.name)).toBeNull()
})

it('keeps NGOs visible during a sponsor outage and lets visitors retry the sponsor list', async () => {
  let attempts = 0
  vi.spyOn(apiClient, 'get').mockImplementation(async url => {
    if (url === '/content/ngos') return ok([ngo])
    if (++attempts === 1) throw new Error('503')
    return ok([])
  })
  mount()
  expect(await screen.findByText(ngo.name)).toBeTruthy()
  const sponsors = screen.getByRole('region', { name: 'Sponsoring partners' })
  fireEvent.click(within(await within(sponsors).findByRole('alert')).getByRole('button'))
  expect(await within(sponsors).findByText('No sponsoring partners yet.')).toBeTruthy()
  expect(screen.getByText(ngo.name)).toBeTruthy()
})

it('refreshes both mounted directories after an Admin hides a sponsor', async () => {
  let visible = true
  vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
    if (url === '/content/ngos') return ok([ngo])
    return ok(includesInactive(config?.params) || visible ? [{ ...sponsor, isActive: visible }] : [])
  })
  const update = vi.spyOn(apiClient, 'put').mockImplementation(async (_url, data) => {
    visible = (data as { isActive: boolean }).isActive
    return { data: { success: true } }
  })
  mount(true)
  const sponsors = screen.getByRole('region', { name: 'Sponsoring partners' })
  expect(await within(sponsors).findByText(sponsor.name)).toBeTruthy()
  fireEvent.click(await screen.findByRole('button', { name: 'Edit ' + sponsor.name }))
  const dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('checkbox'))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }))
  expect(await within(sponsors).findByText('No sponsoring partners yet.')).toBeTruthy()
  expect(update).toHaveBeenCalledWith('/content/partners/7', expect.objectContaining({ isActive: false }))
  const row = screen.getByRole('row', { name: /Oak Sponsor/ })
  expect(within(row).getByText(/Hidden/)).toBeTruthy()
})
