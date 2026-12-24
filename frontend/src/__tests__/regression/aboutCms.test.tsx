import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { AboutCmsPage } from '@/pages/content/AboutCmsPage'
import { apiClient } from '@/services/apiClient'
import { queryKeys } from '@/constants/queryKeys'

function article(slug: string) {
  return { data: { success: true, data: {
    slug, title: 'Article ' + slug, content: 'Body ' + slug, updatedAt: '2026-12-01',
  } } }
}

function failure(status?: number, code?: string) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Internal diagnostic', code, config, undefined,
    status ? { status, data: {}, statusText: '', headers: {}, config } : undefined)
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } })
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/about/a']}>
    <Link to="/about/b">Open B</Link><Link to="/about/c">Open C</Link>
    <Routes><Route path="/about/:slug" element={<AboutCmsPage />} /></Routes>
  </MemoryRouter></QueryClientProvider>)
  return client
}

beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(() => { cleanup(); onlineManager.setOnline(true); vi.restoreAllMocks() })

it('shows a 404 without retrying or offering retry', async () => {
  const get = vi.spyOn(apiClient, 'get').mockRejectedValue(failure(404))
  mount()
  expect(await screen.findByRole('heading', { name: 'Page Not Found' })).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
  expect(get).toHaveBeenCalledTimes(1)
})

it.each([
  ['en', 'Content is temporarily unavailable', 'Try Again'],
  ['vi', 'Tạm thời không tải được nội dung', 'Thử lại'],
])('shows localized 503 feedback then recovers only after manual retry (%s)', async (lang, title, retry) => {
  await i18n.changeLanguage(lang)
  const get = vi.spyOn(apiClient, 'get').mockRejectedValueOnce(failure(503)).mockResolvedValue(article('a'))
  mount()
  expect(await screen.findByRole('heading', { name: title })).toBeTruthy()
  expect(get).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Internal diagnostic')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: retry }))
  expect(await screen.findByText('Body a')).toBeTruthy()
  expect(get).toHaveBeenCalledTimes(2)
})

it.each([['server', failure(500)], ['timeout', failure(undefined, 'ECONNABORTED')],
  ['network', failure(undefined, 'ERR_NETWORK')]] as const)('offers retry for %s failures', async (kind, error) => {
  if (kind === 'network') onlineManager.setOnline(false)
  vi.spyOn(apiClient, 'get').mockRejectedValue(error)
  mount()
  expect(await screen.findByRole('button', { name: 'Try Again' })).toBeTruthy()
  expect(screen.queryByText('Page Not Found')).toBeNull()
})

it('hides the previous article immediately and ignores a late response after switching slugs', async () => {
  let completeB!: (data: ReturnType<typeof article>) => void
  const pendingB = new Promise<ReturnType<typeof article>>(resolve => { completeB = resolve })
  vi.spyOn(apiClient, 'get').mockImplementation(async url => url.endsWith('/b') ? pendingB : article(url.split('/').pop()!))
  const client = mount()
  await screen.findByText('Body a')
  fireEvent.click(screen.getByText('Open B'))
  expect(await screen.findByText('Loading article...')).toBeTruthy()
  expect(screen.queryByText('Body a')).toBeNull()
  fireEvent.click(screen.getByText('Open C'))
  await screen.findByText('Body c')
  await act(async () => { completeB(article('b')); await pendingB })
  await waitFor(() => expect(client.isFetching({ queryKey: queryKeys.content.aboutPage('b') })).toBe(0))
  expect(screen.getByText('Body c')).toBeTruthy()
  expect(screen.queryByText('Body b')).toBeNull()
})
