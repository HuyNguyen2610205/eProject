import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import i18n from '@/i18n'
import { ImpactTransparencySection } from '@/components/home/ImpactTransparencySection'

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const viMode = async () => { await act(async () => { await i18n.changeLanguage('vi') }) }
beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(cleanup)
it('B20-030 Default financial allocations fully account for contributions', () => {
  render(<ImpactTransparencySection />)
  const shares = screen.getAllByText(/^\d+%$/).map(node => parseInt(node.textContent!))
  expect(shares).toHaveLength(3)
  expect(shares.reduce((a, b) => a + b, 0)).toBe(100)
  expect(screen.queryByText('Independent Public Filing Records')).toBeNull()
})
it('B20-031 Vietnamese financial view localizes allocation categories as well as headings', async () => {
  await viMode()
  render(<ImpactTransparencySection />)
  expect(screen.getByText(/Từng \$1 quyên góp/)).toBeTruthy()
  const english = ['Direct Field Programs & Equipment', 'Frontline Logistics & Field Staff', 'Compliance, Auditing & Secure Tech']
  expect(english.filter(label => screen.queryByText(label))).toEqual([])
  const vietnamese = ['Chương trình thực địa và trang thiết bị', 'Hậu cần và nhân sự thực địa', 'Tuân thủ, kiểm toán và công nghệ bảo mật']
  const shares = ['88%', '8%', '4%']
  vietnamese.forEach((label, i) => expect(screen.getByText(label).parentElement?.textContent).toContain(shares[i]))
  await act(async () => { await i18n.changeLanguage('en') })
  english.forEach((label, i) => expect(screen.getByText(label).parentElement?.textContent).toContain(shares[i]))
  expect(vietnamese.filter(label => screen.queryByText(label))).toEqual([])
})
it('B20-032 Methodology shows vetting, disbursement and stewardship in order', () => {
  render(<ImpactTransparencySection />)
  click('3-Stage Verification Pipeline')
  const stages = screen.getAllByText(/Pre-deployment vetting|Tranche release protection|Long-term stewardship/)
  expect(stages.map(s => s.textContent)).toEqual(['Pre-deployment vetting', 'Tranche release protection', 'Long-term stewardship'])
  expect(screen.queryByText('Federal EIN:')).toBeNull()
})
it('B20-033 Language change keeps current methodology stage content mounted', async () => {
  render(<ImpactTransparencySection />)
  click('3-Stage Verification Pipeline')
  await viMode()
  expect(screen.getByText('Giải Ngân Theo Cột Mốc Nghiệm Thu')).toBeTruthy()
  expect(screen.getByText('Giám Sát Vận Hành Hậu Kỳ')).toBeTruthy()
  expect(screen.queryByText('Long-term stewardship')).toBeNull()
})
it('B20-034 Missing original filings do not expose active downloads', () => {
  render(<ImpactTransparencySection />)
  click('Audited Public Filings')
  const missing = screen.getAllByText('Original file unavailable')
  expect(missing).toHaveLength(3)
  for (const item of missing) expect(item.closest('button')?.disabled).toBe(true)
  expect(document.querySelector('a[download]')).toBeNull()
})
it('B20-035 Ledger shortcut survives switching to Vietnamese audit records', async () => {
  await viMode()
  render(<ImpactTransparencySection />)
  click('Hồ Sơ Kiểm Toán Công Khai')
  expect(screen.getByText('Hồ Sơ Pháp Lý & Báo Cáo Kiểm Toán Độc Lập')).toBeTruthy()
  expect(screen.getByRole('link', { name: /Xem sổ giải ngân/ }).getAttribute('href')).toBe('#ledger')
})
it('B20-036 Returning from filings restores financial disclosure without stale audit controls', () => {
  render(<ImpactTransparencySection />)
  click('Audited Public Filings')
  click('Capital Allocation Model')
  expect(screen.getByText('Federal EIN:')).toBeTruthy()
  expect(screen.queryByText('2025 IRS Form 990 (Full Return)')).toBeNull()
  expect(screen.getByText('88%')).toBeTruthy()
})
