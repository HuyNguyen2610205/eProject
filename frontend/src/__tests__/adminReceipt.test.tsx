import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminDonationsPage } from '@/pages/admin/AdminDonationsPage'
import { donationService } from '@/services/donationService'
import type { DonationResponse } from '@/types/donation'
import i18n from '@/i18n'
vi.mock('@/components/admin/DonorDirectory', () => ({ DonorDirectory: () => <div>Directory</div> }))
afterEach(() => { cleanup(); vi.restoreAllMocks() })
const gift: DonationResponse = { id:'gift-1', transactionCode:'GD-SELECTED', causeId:1,
  causeName:'School', causeSlug:'school', donorName:'Donor', donorEmail:'donor@example.com',
  amount:25, paymentMethod:'MockCard', status:'Successful', createdAt:'2026-12-01T12:00:00Z' }
async function mount(path: string, language = 'en', statuses = Array<string>(15).fill('Successful')) {
  await i18n.changeLanguage(language)
  vi.spyOn(donationService,'getAdminStats').mockResolvedValue({success:true,message:'',errors:null,data:{
    totalAmountRaised:25,totalDonationsCount:15,successfulDonationsCount:15,pendingDonationsCount:0,failedDonationsCount:0,causesStats:[]}})
  vi.spyOn(donationService,'getAllDonations').mockResolvedValue({ success:true,message:'',errors:null,hasNextPage:false,
    data:statuses.map((status,i)=>({...gift,status,id:'row-'+i,transactionCode:'GD-'+i})) })
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><AdminDonationsPage /></MemoryRouter></QueryClientProvider>)
}
it('translates the ledger and only offers receipts for paid rows', async () => {
  await mount('/admin/donations', 'vi', ['Successful', 'Completed', 'Pending', 'Failed'])
  fireEvent.click(screen.getByRole('button', { name: 'Sổ giao dịch' }))
  await screen.findByText('GD-3')
  for (const label of ['Thành công', 'Đã hoàn thành', 'Đang xử lý', 'Thất bại']) {
    expect(screen.getByRole('cell', { name: label })).toBeTruthy()
  }
  expect(screen.getAllByRole('button', { name: 'Xem biên lai quyên góp' })).toHaveLength(2)
  expect(screen.getByRole('option', { name: 'Tất cả trạng thái' })).toBeTruthy()
})

it.each(['Pending', 'Failed'])('blocks a direct receipt for a %s payment', async status => {
  vi.spyOn(donationService, 'getAdminReceipt').mockResolvedValue({ ...gift, status })
  await mount('/admin/donations?receipt=gift-1')
  expect(await screen.findByText('No receipt available')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('opens the selected receipt independently of the visible page, then closes it',async()=>{
  const fetch=vi.spyOn(donationService,'getAdminReceipt').mockResolvedValue(gift)
  await mount('/admin/donations?receipt=gift-1')
  const dialog=await screen.findByRole('dialog')
  expect(within(dialog).getByText('GD-SELECTED')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('gift-1',expect.anything())
  expect(screen.getByRole('button',{name:'Transaction ledger'}).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(within(dialog).getAllByRole('button',{name:'Close'})[0])
  expect(screen.queryByRole('dialog')).toBeNull()
})
it('disables Next for exactly one complete page',async()=>{
  await mount('/admin/donations')
  fireEvent.click(screen.getByRole('button',{name:'Transaction ledger'}))
  await screen.findByText('GD-14')
  expect((screen.getByRole('button',{name:/next/i}) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByRole('columnheader',{name:'Transaction code'})).toBeTruthy()
})
