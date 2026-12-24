import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CampaignCard } from '@/components/causes/CampaignCard'
import type { Campaign } from '@/types/charity'
import { campaign } from './fixture'

const language = vi.hoisted(() => ({ language: 'vi-VN' }))
vi.mock('react-i18next', async importOriginal => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ i18n: language }),
}))
afterEach(cleanup)

function open(fields: Partial<Campaign>, locale = 'vi-VN') {
  language.language = locale
  const row = campaign(fields)
  const donate = vi.fn()
  render(<MemoryRouter><CampaignCard campaign={row} onDonateToCampaign={donate} /></MemoryRouter>)
  return { row, donate }
}

it('B11-001 active card passes the selected campaign once', () => {
  const { donate, row } = open({})
  fireEvent.click(screen.getByRole('button', { name: 'Ủng hộ ngay' }))
  expect(donate.mock.calls).toEqual([[row]])
})

it('B11-002 paused campaign blocks payment but keeps the story link', () => {
  const { donate } = open({ status: 'paused' })
  fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
  expect(donate).not.toHaveBeenCalled()
  expect(screen.getByRole('link', { name: 'Chi tiết' }).getAttribute('href')).toBe('/campaigns/school')
})

it('B11-003 future campaign advertises its start restriction in English', () => {
  open({ status: 'upcoming' }, 'en')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Not started' }).disabled).toBe(true)
})

it('B11-004 completed below goal does not claim funding success', () => {
  open({ status: 'completed' }, 'en-US')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Completed' }).disabled).toBe(true)
  expect(screen.queryByText('Funded')).toBeNull()
})

it('B11-005 both links use numeric fallback when the slug is missing', () => {
  open({ slug: '' }, 'en')
  expect(screen.getAllByRole('link').map(x => x.getAttribute('href'))).toEqual(['/campaigns/71', '/campaigns/71'])
})

it('B11-006 broken image switches once to the library placeholder', () => {
  open({})
  const image = screen.getByRole<HTMLImageElement>('img', { name: 'Lớp học' })
  fireEvent.error(image)
  expect(image.getAttribute('src')).toBe('/classroom-library.jpg')
  const setter = vi.spyOn(image, 'src', 'set')
  fireEvent.error(image)
  expect(setter).not.toHaveBeenCalled()
  setter.mockRestore()
})

it('B11-007 critical card falls back to story and shows location', () => {
  open({ urgency: 'critical', subtitle: '' })
  expect(screen.getByText('Khẩn cấp')).toBeTruthy()
  expect(screen.getByText('A small library')).toBeTruthy()
  expect(screen.getByText('Huế')).toBeTruthy()
})

it('B11-008 urgent is distinct from critical and preserves fractional progress', () => {
  open({ urgency: 'urgent', location: '' }, 'en')
  expect(screen.getByText('Urgent')).toBeTruthy()
  expect(screen.queryByText('Critical')).toBeNull()
  expect(screen.getByText('33.3%')).toBeTruthy()
})

it('B11-009 overfunding caps visible progress at one hundred percent', () => {
  open({ raisedAmount: 120 })
  expect(screen.getByText('100%')).toBeTruthy()
  expect(screen.getByText('Đạt mục tiêu')).toBeTruthy()
})

it('B11-010 zero target cannot imply that a campaign with no donations is funded', () => {
  open({ raisedAmount: 0, goalAmount: 0 }, 'en')
  expect(screen.getByText('0%')).toBeTruthy()
  expect(screen.queryByText('Funded')).toBeNull()
})
