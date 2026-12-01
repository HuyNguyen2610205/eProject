import { useState, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Search,
  Copy,
  Check,
  Eye,
  X,
  FileSpreadsheet,
  Plus,
  Mail,
  Phone,
  Receipt,
  UserX,
  Star,
  Send,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAdminStatsQuery, useAdminDonationsQuery } from '@/hooks/queries'
import { DonationResponse } from '@/types/donation'
import { donationService } from '@/services/donationService'
import { AddDonorModal, InitialDonationPayload } from '@/components/admin/AddDonorModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/common/ErrorState'
import { formatCurrency, formatDate } from '@/utils/format'
import { getLocalizedStatus } from '@/utils/statusTranslation'
import { toast } from 'sonner'

// 1. Interfaces
interface DonorProfile {
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  totalDonated: number
  giftsCount: number
  averageGift: number
  frequency: 'Monthly' | 'Quarterly' | 'One-time' | 'Annual'
  lastGiftDate: string
  lastGiftAmount: number
  tier: 'Gold' | 'Silver' | 'Bronze' | 'Supporter'
  status: 'Active' | 'Inactive' | 'At-Risk'
  history: {
    campaign: string
    amount: number
    date: string
    status?: 'Success' | 'Pending'
  }[]
  interactions: {
    type: 'Email' | 'Phone' | 'Meeting'
    description: string
    date: string
  }[]
}

// 2. Initial Donors Catalog (Matched with Superdesign specifications)
const INITIAL_DONORS: DonorProfile[] = [
  {
    id: 'donor-1',
    name: 'Maya Thompson',
    email: 'maya@example.com',
    phone: '+1 (555) 234-5678',
    avatar: 'https://i.pravatar.cc/150?img=12',
    totalDonated: 0,
    giftsCount: 0,
    averageGift: 0,
    frequency: 'One-time',
    lastGiftDate: '—',
    lastGiftAmount: 0,
    tier: 'Supporter',
    status: 'Active',
    history: [],
    interactions: [],
  },
  {
    id: 'donor-2',
    name: 'David Chen',
    email: 'dchen@webmail.org',
    phone: '+1 (555) 345-6789',
    avatar: 'https://i.pravatar.cc/150?img=25',
    totalDonated: 0,
    giftsCount: 0,
    averageGift: 0,
    frequency: 'One-time',
    lastGiftDate: '—',
    lastGiftAmount: 0,
    tier: 'Supporter',
    status: 'Active',
    history: [],
    interactions: [],
  },
  {
    id: 'donor-3',
    name: 'Marcus Wright',
    email: 'm.wright@studio.net',
    phone: '+1 (555) 456-7890',
    avatar: 'https://i.pravatar.cc/150?img=44',
    totalDonated: 0,
    giftsCount: 0,
    averageGift: 0,
    frequency: 'One-time',
    lastGiftDate: '—',
    lastGiftAmount: 0,
    tier: 'Supporter',
    status: 'Inactive',
    history: [],
    interactions: [],
  },
  {
    id: 'donor-4',
    name: 'Elena Rodriguez',
    email: 'elena.r@webmail.com',
    phone: '+1 (555) 567-8901',
    avatar: 'https://i.pravatar.cc/150?img=32',
    totalDonated: 0,
    giftsCount: 0,
    averageGift: 0,
    frequency: 'One-time',
    lastGiftDate: '—',
    lastGiftAmount: 0,
    tier: 'Supporter',
    status: 'Active',
    history: [],
    interactions: [],
  },
  {
    id: 'donor-5',
    name: 'James Wilson',
    email: 'j.wilson@corp.com',
    phone: '+1 (555) 678-9012',
    avatar: 'https://i.pravatar.cc/150?img=47',
    totalDonated: 0,
    giftsCount: 0,
    averageGift: 0,
    frequency: 'One-time',
    lastGiftDate: '—',
    lastGiftAmount: 0,
    tier: 'Supporter',
    status: 'Inactive',
    history: [],
    interactions: [],
  },
]

const LOCAL_STORAGE_DONORS_KEY = 'rt_admin_donors_catalog'

function getInitialDonors(): DonorProfile[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_DONORS_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch (err) {
    console.error('Failed to parse donors from localStorage', err)
  }
  return INITIAL_DONORS
}

const DONATION_STATUS_STYLES: Record<string, string> = {
  Successful: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  Pending: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  Failed: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
}

const PAGE_SIZE = 15

export function AdminDonationsPage() {
  const { t } = useTranslation(['admin', 'common'])
  const queryClient = useQueryClient()

  // Tab switch: 'directory' (Donor Management) vs 'ledger' (Raw transactions)
  const [activeTab, setActiveTab] = useState<'directory' | 'ledger'>('directory')

  // Donor Management State
  const [donors, setDonors] = useState<DonorProfile[]>(getInitialDonors)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [selectedDonorId, setSelectedDonorId] = useState<string>('donor-1')
  const [donorSearch, setDonorSearch] = useState('')
  const [tierFilter, setTierFilter] = useState('all')
  const [statusFilterDonor, setStatusFilterDonor] = useState('all')
  const [timeRangeFilter, setTimeRangeFilter] = useState('all')
  const [selectedDonorIds, setSelectedDonorIds] = useState<string[]>([])

  // Raw Ledger State
  const [statusFilter, setStatusFilter] = useState('')
  const [causeIdFilter, setCauseIdFilter] = useState('')
  const [page, setPage] = useState(1)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [selectedDonation, setSelectedDonation] = useState<DonationResponse | null>(null)

  const { data: summary, isLoading: isStatsLoading, error: statsError } = useAdminStatsQuery()
  const {
    data: donations = [],
    isLoading: isDonationsLoading,
    error: donationsError,
  } = useAdminDonationsQuery({
    status: statusFilter || undefined,
    causeId: causeIdFilter ? Number(causeIdFilter) : undefined,
    page,
    pageSize: PAGE_SIZE,
  })

  const isLoading = isStatsLoading || isDonationsLoading
  const loadError = statsError || donationsError ? 'Không tải được dữ liệu quyên góp.' : null

  // Save donors state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_DONORS_KEY, JSON.stringify(donors))
    } catch (err) {
      console.error('Failed to save donors to localStorage', err)
    }
  }, [donors])

  // Extract available campaigns from backend stats summary or fall back to standard list
  const availableCampaigns = useMemo(() => {
    if (summary?.causesStats && summary.causesStats.length > 0) {
      return summary.causesStats.map((c) => ({
        id: c.causeId,
        name: c.causeName,
      }))
    }
    return [
      { id: 1, name: 'A classroom for every child (Education)' },
      { id: 2, name: 'Good food, strong futures (Child Nutrition)' },
      { id: 3, name: 'A place to put down roots (Livelihoods)' },
      { id: 4, name: 'Solar-Powered Clean Water Boreholes (Clean Water)' },
      { id: 5, name: 'Mobile Neonatal & Maternal Clinics (Healthcare)' },
      { id: 6, name: 'Highland Agroforestry (Environment)' },
    ]
  }, [summary?.causesStats])

  // Filtered Donors list
  const filteredDonors = useMemo(() => {
    return donors.filter((donor) => {
      const matchesSearch =
        donor.name.toLowerCase().includes(donorSearch.toLowerCase()) ||
        donor.email.toLowerCase().includes(donorSearch.toLowerCase())
      const matchesTier = tierFilter === 'all' || donor.tier.toLowerCase() === tierFilter.toLowerCase()
      const matchesStatus = statusFilterDonor === 'all' || donor.status.toLowerCase() === statusFilterDonor.toLowerCase()
      
      // Simple date match logic for time range
      let matchesTimeRange = true
      if (timeRangeFilter === '30days') {
        matchesTimeRange = donor.lastGiftDate.includes('Oct') || donor.lastGiftDate.includes('Hôm nay') || donor.lastGiftDate.includes('Today')
      } else if (timeRangeFilter === '90days') {
        matchesTimeRange = !donor.lastGiftDate.includes('Jan')
      }

      return matchesSearch && matchesTier && matchesStatus && matchesTimeRange
    })
  }, [donors, donorSearch, tierFilter, statusFilterDonor, timeRangeFilter])

  const selectedDonor = useMemo(() => {
    return donors.find((d) => d.id === selectedDonorId) || donors[0]
  }, [donors, selectedDonorId])

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(code)
    toast.success(`Đã sao chép mã giao dịch: ${code}`)
    setTimeout(() => setCopiedCode(null), 2500)
  }

  const handleSelectAllDonors = () => {
    if (selectedDonorIds.length === filteredDonors.length) {
      setSelectedDonorIds([])
    } else {
      setSelectedDonorIds(filteredDonors.map((d) => d.id))
    }
  }

  const handleToggleDonorSelect = (id: string) => {
    setSelectedDonorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleExportCsv = () => {
    const headers = ['Donor Name', 'Email', 'Phone', 'Total Donated', 'Tier', 'Status', 'Gifts Count', 'Frequency', 'Last Gift Date']
    const rows = filteredDonors.map((d) => [
      `"${d.name.replace(/"/g, '""')}"`,
      `"${d.email.replace(/"/g, '""')}"`,
      `"${d.phone.replace(/"/g, '""')}"`,
      d.totalDonated,
      `"${d.tier}"`,
      `"${d.status}"`,
      d.giftsCount,
      `"${d.frequency}"`,
      `"${d.lastGiftDate}"`,
    ])

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `RootedTogether_Donors_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Đã xuất danh sách nhà hảo tâm thành công.')
  }

  const handleSaveDonor = async (newDonor: DonorProfile, initialDonation?: InitialDonationPayload) => {
    if (initialDonation) {
      try {
        await donationService.donate({
          causeId: initialDonation.causeId,
          amount: initialDonation.amount,
          donorName: newDonor.name,
          donorEmail: newDonor.email,
          donorPhone: newDonor.phone || undefined,
          cardHolderName: newDonor.name,
          cardNumber: '4000 0000 0000 0000',
          expiryDate: '12/29',
          cvv: '999',
          notes: `Ghi nhận trực tiếp từ Quản trị viên (Admin). Mã tham chiếu: ${initialDonation.referenceCode || 'N/A'}. Phương thức: ${initialDonation.paymentMethod}`,
        })
        queryClient.invalidateQueries({ queryKey: ['adminDonations'] })
        queryClient.invalidateQueries({ queryKey: ['adminStats'] })
      } catch (err) {
        console.warn('Backend donation creation warning:', err)
      }
    }

    setDonors((prev) => [newDonor, ...prev])
    setSelectedDonorId(newDonor.id)
    toast.success(`Đã thêm nhà hảo tâm ${newDonor.name} vào danh sách thành công!`)
  }

  const handleRemoveDonor = (donor: DonorProfile) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa/lưu trữ nhà hảo tâm ${donor.name}?`)) {
      setDonors(donors.filter((d) => d.id !== donor.id))
      toast.success(`Đã xóa nhà hảo tâm ${donor.name}.`)
    }
  }

  const handleOpenDirectMessage = (donor: DonorProfile) => {
    const msg = window.prompt(`Nhập tin nhắn trực tiếp gửi tới ${donor.name} (${donor.email}):`)
    if (msg?.trim()) {
      toast.success(`Tin nhắn đã được gửi tới ${donor.name}!`)
    }
  }

  return (
    <div className="space-y-8 font-sans p-2 sm:p-4 lg:p-6 text-ink dark:text-cream">
      {/* 1. Quick Actions */}
      <div className="flex items-center justify-end gap-3">
        <button
          id="export-data-btn"
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-2 rounded-full border border-ink/10 dark:border-white/10 px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-cream dark:hover:bg-white/5 text-ink dark:text-cream transition shadow-2xs cursor-pointer"
        >
          <Download className="w-4 h-4 text-ink/60 dark:text-cream/60" />
          <span>{t('donations.exportCsv')}</span>
        </button>

        <button
          id="add-donor-btn"
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-white text-xs font-bold uppercase tracking-widest hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('donations.addDonor')}</span>
        </button>
      </div>

      {/* View Mode Toggle: Directory vs Raw Transactions Ledger */}
      <div className="flex border-b border-ink/10 dark:border-white/10 gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`pb-3 text-sm font-semibold transition relative cursor-pointer ${
            activeTab === 'directory'
              ? 'text-forest dark:text-leaf border-b-2 border-forest dark:border-leaf font-bold'
              : 'text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream'
          }`}
        >
          {t('donations.title')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 text-sm font-semibold transition relative cursor-pointer ${
            activeTab === 'ledger'
              ? 'text-forest dark:text-leaf border-b-2 border-forest dark:border-leaf font-bold'
              : 'text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream'
          }`}
        >
          {t('transparency.ledgerBadge', { ns: 'pages' })} ({donations.length || 0})
        </button>
      </div>

      {/* TAB 1: DONOR DIRECTORY & MANAGEMENT (Rooted Together 2-Column Design) */}
      {activeTab === 'directory' && (
        <div className="flex flex-col xl:flex-row items-start gap-8">
          
          {/* Left Column: Search, Filters, Table */}
          <main className="flex-1 w-full flex flex-col gap-6">
            
            {/* Summary Stats Row */}
            <div className="flex items-center gap-6">
              <div className="text-sm text-ink/50 dark:text-cream/50">
                Total Active Donors: <span className="font-bold text-ink dark:text-cream">{summary?.totalDonationsCount || 0}</span>
              </div>
              <div className="w-px h-4 bg-ink/10 dark:bg-white/10" />
              <div className="text-sm text-ink/50 dark:text-cream/50">
                Total Raised: <span className="font-bold text-forest dark:text-leaf">{formatCurrency(summary?.totalAmountRaised || 0)}</span>
              </div>
            </div>

            {/* Search & Filters Card */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40 dark:text-cream/40" />
                  <input
                    type="text"
                    placeholder={t('donations.searchPlaceholder')}
                    value={donorSearch}
                    onChange={(e) => setDonorSearch(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-cream/40 dark:bg-black/20 rounded-xl text-sm outline-none border border-transparent focus:border-forest/30 transition text-ink dark:text-cream"
                  />
                </div>

                {/* Tier Filter */}
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                  className="bg-cream/40 dark:bg-black/20 px-4 py-3 rounded-xl text-sm outline-none border border-transparent focus:border-forest/30 transition text-ink dark:text-cream cursor-pointer"
                >
                  <option value="all">{t('donations.filterTiers.all')}</option>
                  <option value="gold">{t('donations.filterTiers.gold')} ($1000+)</option>
                  <option value="silver">{t('donations.filterTiers.silver')} ($500-999)</option>
                  <option value="bronze">{t('donations.filterTiers.bronze')} ($100-499)</option>
                  <option value="supporter">{t('donations.filterTiers.supporter')} (&lt;$100)</option>
                </select>

                {/* Status Filter */}
                <select
                  value={statusFilterDonor}
                  onChange={(e) => setStatusFilterDonor(e.target.value)}
                  className="bg-cream/40 dark:bg-black/20 px-4 py-3 rounded-xl text-sm outline-none border border-transparent focus:border-forest/30 transition text-ink dark:text-cream cursor-pointer"
                >
                  <option value="all">{t('status.all', { defaultValue: 'All Status' })}</option>
                  <option value="active">{t('status.active')}</option>
                  <option value="inactive">{t('status.onLeave', { defaultValue: 'Inactive' })}</option>
                  <option value="at-risk">{t('status.underReview', { defaultValue: 'At-Risk' })}</option>
                </select>

                {/* Time Range Filter */}
                <select
                  value={timeRangeFilter}
                  onChange={(e) => setTimeRangeFilter(e.target.value)}
                  className="bg-cream/40 dark:bg-black/20 px-4 py-3 rounded-xl text-sm outline-none border border-transparent focus:border-forest/30 transition text-ink dark:text-cream cursor-pointer"
                >
                  <option value="all">{t('donations.filterTiers.all')}</option>
                  <option value="30days">30 Days</option>
                  <option value="90days">90 Days</option>
                  <option value="year">1 Year</option>
                </select>
              </div>
            </div>

            {/* Donor Table Card */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl overflow-hidden shadow-sm border border-ink/5 dark:border-white/10 flex flex-col">
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-white dark:bg-[#1A231E] z-10">
                    <tr className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 bg-cream/20 dark:bg-white/5 border-b border-ink/5 dark:border-white/10">
                      <th className="py-4 px-4 text-center w-10">
                        <input
                          type="checkbox"
                          checked={selectedDonorIds.length === filteredDonors.length && filteredDonors.length > 0}
                          onChange={handleSelectAllDonors}
                          className="rounded text-forest focus:ring-forest cursor-pointer"
                        />
                      </th>
                      <th className="px-6 py-5 font-bold">{t('donations.table.donor')}</th>
                      <th className="px-6 py-5 font-bold">{t('donations.metrics.totalRaised')}</th>
                      <th className="px-6 py-5 font-bold">{t('donations.table.method')}</th>
                      <th className="px-6 py-5 font-bold">{t('donations.table.date')}</th>
                      <th className="px-6 py-5 font-bold text-center">{t('donations.table.tier')}</th>
                      <th className="px-6 py-5 font-bold text-center">{t('donations.table.status')}</th>
                      <th className="px-6 py-5 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="text-sm text-ink/70 dark:text-cream/70 divide-y divide-ink/5 dark:divide-white/5">
                    {filteredDonors.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-ink/40 dark:text-cream/40 text-xs">
                          {t('donations.empty')}
                        </td>
                      </tr>
                    ) : (
                      filteredDonors.map((donor) => {
                        const isSelected = donor.id === selectedDonorId
                        return (
                          <tr
                            key={donor.id}
                            onClick={() => setSelectedDonorId(donor.id)}
                            className={`transition cursor-pointer ${
                              isSelected
                                ? 'bg-forest/5 dark:bg-forest/15 ring-1 ring-forest/30 font-medium'
                                : 'hover:bg-cream/20 dark:hover:bg-white/5'
                            }`}
                          >
                            <td className="py-4 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={selectedDonorIds.includes(donor.id)}
                                onChange={() => handleToggleDonorSelect(donor.id)}
                                className="rounded text-forest focus:ring-forest cursor-pointer"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div>
                                  <p className="font-bold text-ink dark:text-cream">{donor.name}</p>
                                  <p className="text-[10px] text-ink/40 dark:text-cream/40">{donor.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 font-bold text-forest dark:text-leaf">
                              {formatCurrency(donor.totalDonated)}
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-1 rounded-md bg-sage dark:bg-forest/20 text-[10px] font-bold text-ink dark:text-cream">
                                {donor.frequency}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-[11px] text-ink/60 dark:text-cream/60">
                              {donor.lastGiftDate}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span
                                className={`text-[9px] px-2 py-1 rounded-full font-bold uppercase ${
                                  donor.tier === 'Gold'
                                    ? 'tier-gold'
                                    : donor.tier === 'Silver'
                                    ? 'tier-silver'
                                    : donor.tier === 'Bronze'
                                    ? 'tier-bronze'
                                    : 'tier-supporter'
                                }`}
                              >
                                {donor.tier}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span
                                className={`text-[9px] font-bold uppercase ${
                                  donor.status === 'Active'
                                    ? 'text-forest dark:text-leaf'
                                    : donor.status === 'At-Risk'
                                    ? 'text-red-500'
                                    : 'text-ink/30 dark:text-cream/30'
                                }`}
                              >
                                {donor.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                title="Message"
                                onClick={() => handleOpenDirectMessage(donor)}
                                className="text-ink/30 dark:text-cream/40 hover:text-forest dark:hover:text-leaf transition px-2 cursor-pointer"
                              >
                                <Mail className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination footer */}
              <div className="p-6 flex items-center justify-between border-t border-ink/5 dark:border-white/10 bg-cream/10 dark:bg-white/5">
                <p className="text-xs text-ink/40 dark:text-cream/40">
                  Showing {filteredDonors.length} of 847 donors
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled
                    className="px-3 py-1.5 border border-ink/10 dark:border-white/10 rounded-lg text-xs hover:bg-cream dark:hover:bg-white/5 transition disabled:opacity-30 cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 border border-ink/10 dark:border-white/10 rounded-lg text-xs bg-white dark:bg-[#1A231E] text-forest dark:text-leaf font-bold shadow-xs cursor-pointer"
                  >
                    1
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 border border-ink/10 dark:border-white/10 rounded-lg text-xs hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer"
                  >
                    2
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 border border-ink/10 dark:border-white/10 rounded-lg text-xs hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer"
                  >
                    3
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 border border-ink/10 dark:border-white/10 rounded-lg text-xs hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </main>

          {/* Right Column: Detail Panel */}
          <aside className="w-full xl:w-[400px] flex flex-col gap-6 shrink-0 xl:sticky xl:top-6">
            
            {/* 1. Donor Profile Card */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10">
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-3xl bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center mb-4">
                  <span className="font-serif text-2xl font-bold">
                    {selectedDonor.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <h2 className="serif text-2xl font-bold text-ink dark:text-cream leading-tight">
                  {selectedDonor.name}
                </h2>
                <p className="text-xs text-ink/40 dark:text-cream/40 mt-0.5">{selectedDonor.email}</p>
                <div className="mt-4 flex items-center gap-2">
                  <span
                    className={`text-[9px] px-3 py-1 rounded-full font-bold uppercase flex items-center gap-1 ${
                      selectedDonor.tier === 'Gold'
                        ? 'tier-gold'
                        : selectedDonor.tier === 'Silver'
                        ? 'tier-silver'
                        : selectedDonor.tier === 'Bronze'
                        ? 'tier-bronze'
                        : 'tier-supporter'
                    }`}
                  >
                    <Star className="w-3 h-3 fill-current" />
                    <span>{selectedDonor.tier} Tier</span>
                  </span>
                  <span className="bg-forest/10 text-forest text-[9px] px-3 py-1 rounded-full font-bold uppercase">
                    {selectedDonor.status}
                  </span>
                </div>
              </div>

              {/* 4-Metric Grid */}
              <div className="mt-8 grid grid-cols-2 gap-6 pt-8 border-t border-ink/5 dark:border-white/10">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-1 font-bold">
                    Total Donated
                  </p>
                  <p className="text-xl font-bold text-forest dark:text-leaf">
                    {formatCurrency(selectedDonor.totalDonated)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-1 font-bold">
                    Number of Gifts
                  </p>
                  <p className="text-xl font-bold text-ink dark:text-cream">
                    {selectedDonor.giftsCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-1 font-bold">
                    Average Gift
                  </p>
                  <p className="text-lg font-bold text-ink dark:text-cream">
                    {formatCurrency(selectedDonor.averageGift)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-1 font-bold">
                    Last Gift
                  </p>
                  <p className="text-sm font-bold text-ink dark:text-cream truncate">
                    {selectedDonor.lastGiftDate}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Donation History */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10">
              <div className="flex items-center justify-between mb-6">
                <h3 className="serif text-lg font-bold text-ink dark:text-cream">History</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('ledger')}
                  className="text-xs font-bold text-forest hover:text-ink dark:text-leaf dark:hover:text-cream transition cursor-pointer"
                >
                  View All
                </button>
              </div>

              <div className="space-y-6 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-ink/5 dark:before:bg-white/10">
                {selectedDonor.history.map((h, i) => (
                  <div key={i} className="relative pl-8">
                    {i === 0 ? (
                      <span className="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-forest/10 border border-forest grid place-items-center text-forest">
                        <span className="w-1.5 h-1.5 rounded-full bg-forest" />
                      </span>
                    ) : (
                      <span className="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-ink/5 dark:bg-white/10 border border-ink/10 dark:border-white/10" />
                    )}
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-bold text-ink dark:text-cream">
                          {formatCurrency(h.amount)}{' '}
                          <span className="text-ink/40 dark:text-cream/40 font-normal">to {h.campaign}</span>
                        </p>
                        <p className="text-[10px] text-ink/40 dark:text-cream/40 mt-0.5">{h.date}</p>
                      </div>
                      <span className="text-[9px] font-bold uppercase text-forest bg-sage dark:bg-forest/20 px-2 py-0.5 rounded">
                        Success
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Communications / Interactions */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10">
              <div className="flex items-center justify-between mb-6">
                <h3 className="serif text-lg font-bold text-ink dark:text-cream">Interactions</h3>
                <span className="text-xs font-bold text-forest dark:text-leaf">All Logs</span>
              </div>
              <div className="space-y-4">
                {selectedDonor.interactions.map((it, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-2xl bg-cream/50 dark:bg-white/5 border border-ink/5 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {it.type === 'Email' ? (
                        <Mail className="w-4 h-4 text-forest dark:text-leaf shrink-0" />
                      ) : (
                        <Phone className="w-4 h-4 text-earth shrink-0" />
                      )}
                      <p className="text-[10px] font-bold uppercase text-ink dark:text-cream">
                        {it.type === 'Email' ? 'Email Sent' : 'Phone Call'}
                      </p>
                      <span className="text-[9px] text-ink/30 dark:text-cream/40 ml-auto">{it.date}</span>
                    </div>
                    <p className="text-xs text-ink/70 dark:text-cream/70 leading-relaxed">{it.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Action Panel */}
            <div className="space-y-3 pt-2">
              <button
                id="msg-btn"
                type="button"
                onClick={() => handleOpenDirectMessage(selectedDonor)}
                className="w-full py-4 rounded-2xl bg-forest text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-ink transition shadow-lg shadow-forest/10 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send Direct Message</span>
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => toast.success(`Mở trình soạn email gửi tới ${selectedDonor.email}`)}
                  className="py-3 rounded-2xl border border-ink/10 dark:border-white/10 text-xs font-bold uppercase tracking-widest hover:bg-cream dark:hover:bg-white/10 text-ink dark:text-cream transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-ink/60 dark:text-cream/60" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => toast.success(`Đã chuẩn bị biên lai thuế gửi tới ${selectedDonor.email}`)}
                  className="py-3 rounded-2xl border border-ink/10 dark:border-white/10 text-xs font-bold uppercase tracking-widest hover:bg-cream dark:hover:bg-white/10 text-ink dark:text-cream transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-forest dark:text-leaf" />
                  <span>Receipt</span>
                </button>
              </div>

              <button
                id="remove-btn"
                type="button"
                onClick={() => handleRemoveDonor(selectedDonor)}
                className="w-full py-3 rounded-2xl text-xs font-bold uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Remove Donor</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: RAW TRANSACTIONS LEDGER (Preserved with live API query support) */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          {/* Stats Bar */}
          {summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
                <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('donations.metrics.totalRaised')}</p>
                <p className="serif text-2xl font-bold text-forest mt-1">{formatCurrency(summary.totalAmountRaised)}</p>
              </div>
              <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
                <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('dashboard.totalDonations')}</p>
                <p className="serif text-2xl font-bold text-ink dark:text-cream mt-1">{summary.totalDonationsCount}</p>
              </div>
              <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
                <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('status.completed')}</p>
                <p className="serif text-2xl font-bold text-forest mt-1">{summary.successfulDonationsCount}</p>
              </div>
              <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
                <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('status.pending')}</p>
                <p className="serif text-2xl font-bold text-amber-600 mt-1">
                  {summary.pendingDonationsCount + summary.failedDonationsCount}
                </p>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
                className="bg-cream/50 dark:bg-black/20 border border-ink/10 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-ink dark:text-cream focus:outline-none focus:border-forest cursor-pointer"
              >
                <option value="">{t('status.all', { defaultValue: 'All Status' })}</option>
                <option value="Successful">{t('status.completed')}</option>
                <option value="Pending">{t('status.pending')}</option>
                <option value="Failed">{t('status.rejected')}</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter('')
                  setCauseIdFilter('')
                  setPage(1)
                }}
                className="px-3 py-2 rounded-xl border border-ink/10 hover:bg-cream dark:hover:bg-white/5 text-xs font-semibold text-ink/60 dark:text-cream/60 transition cursor-pointer"
              >
                {t('common:actions.reset')}
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest text-white text-xs font-semibold shadow-xs hover:bg-ink transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t('donations.exportCsv')}</span>
            </button>
          </div>

          {/* Transactions Table */}
          {loadError ? (
            <ErrorState message={loadError} onRetry={() => void queryClient.invalidateQueries({ queryKey: ['donations'] })} />
          ) : isLoading ? (
            <div className="py-20 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest" />
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1A231E] rounded-2xl border border-ink/10 dark:border-white/10 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-ink/10 bg-cream/40 dark:bg-white/5 text-[10px] uppercase font-bold text-ink/50 dark:text-cream/50 tracking-wider">
                      <th className="py-3.5 px-4">{t('transparency.table.tranche', { ns: 'pages', defaultValue: 'Transaction Code' })}</th>
                      <th className="py-3.5 px-4">{t('donations.table.donor')}</th>
                      <th className="py-3.5 px-4">{t('donations.table.campaign')}</th>
                      <th className="py-3.5 px-4">{t('donations.table.amount')}</th>
                      <th className="py-3.5 px-4">{t('donations.table.status')}</th>
                      <th className="py-3.5 px-4">{t('donations.table.date')}</th>
                      <th className="py-3.5 px-4 text-right">{t('common:actions.view')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/5 dark:divide-white/5">
                    {donations.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-ink/40 dark:text-cream/40">
                          {t('donations.empty')}
                        </td>
                      </tr>
                    ) : (
                      donations.map((d) => (
                        <tr key={d.id} className="hover:bg-cream/30 dark:hover:bg-white/5 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-forest">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(d.transactionCode)}
                              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                              title="Click để sao chép mã"
                            >
                              <span>{d.transactionCode}</span>
                              {copiedCode === d.transactionCode ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3 text-ink/30 dark:text-cream/30" />
                              )}
                            </button>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-ink dark:text-cream">{d.donorName || t('common:anonymous', { defaultValue: 'Anonymous' })}</p>
                            <p className="text-[10px] text-ink/40 dark:text-cream/40">{d.donorEmail}</p>
                          </td>
                          <td className="py-3.5 px-4 text-ink/80 dark:text-cream/80">{d.causeName}</td>
                          <td className="py-3.5 px-4 font-bold text-forest">{formatCurrency(d.amount)}</td>
                          <td className="py-3.5 px-4">
                            <Badge className={DONATION_STATUS_STYLES[d.status]}>
                              {getLocalizedStatus(d.status, t)}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-ink/50 dark:text-cream/50 text-[11px]">{formatDate(d.createdAt)}</td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedDonation(d)}
                              className="p-1.5 rounded-lg border border-ink/10 hover:border-forest text-forest transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="p-4 border-t border-ink/10 dark:border-white/10 flex items-center justify-between text-xs text-ink/60 dark:text-cream/60">
                <span>{t('common:pagination.page', { defaultValue: 'Page' })} {page} ({donations.length} {t('common:pagination.results', { defaultValue: 'results' })})</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-ink/10 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={donations.length < PAGE_SIZE}
                    onClick={() => setPage((p) => p + 1)}
                    className="p-1.5 rounded-lg border border-ink/10 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Receipt Detail */}
          {selectedDonation && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
              <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1A231E] p-6 shadow-xl border border-ink/10 space-y-4">
                <div className="flex items-center justify-between border-b border-ink/10 pb-3">
                  <h3 className="serif text-lg font-bold text-ink dark:text-cream">{t('donations.actions.viewReceipt')}</h3>
                  <button
                    type="button"
                    onClick={() => setSelectedDonation(null)}
                    className="p-1 rounded-md text-ink/40 hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">{t('transparency.table.tranche', { ns: 'pages', defaultValue: 'Transaction Code' })}:</span>
                    <span className="font-mono font-bold text-forest">{selectedDonation.transactionCode}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">{t('donations.table.amount')}:</span>
                    <span className="font-bold text-base text-forest">{formatCurrency(selectedDonation.amount)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">{t('donations.table.campaign')}:</span>
                    <span className="font-medium text-ink dark:text-cream">{selectedDonation.causeName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">{t('donations.table.donor')}:</span>
                    <span className="font-medium text-ink dark:text-cream">{selectedDonation.donorName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">Email:</span>
                    <span className="text-ink/80">{selectedDonation.donorEmail || '—'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-ink/5">
                    <span className="text-ink/50">{t('donations.table.date')}:</span>
                    <span className="text-ink/80">{formatDate(selectedDonation.createdAt)}</span>
                  </div>
                </div>
                <div className="pt-2 flex justify-end">
                  <Button type="button" variant="outline" size="sm" onClick={() => setSelectedDonation(null)}>
                    {t('common:actions.close')}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Donor Modal */}
      <AddDonorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveDonor}
        availableCampaigns={availableCampaigns}
      />
    </div>
  )
}

export default AdminDonationsPage
