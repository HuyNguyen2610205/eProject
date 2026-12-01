import { Campaign, Donation, DashboardStats } from '../types/charity'
import { formatCurrency as formatLocaleCurrency } from './format'

/**
 * Calculates percentage of goal funded, clamped between 0% and 100%
 */
export function calculateProgress(raised: number, goal: number): number {
  if (goal <= 0 || isNaN(goal)) return 0
  if (raised <= 0 || isNaN(raised)) return 0
  const percentage = (raised / goal) * 100
  return Math.min(100, Math.round(percentage * 10) / 10)
}

/**
 * Formats currency utilizing the app's standard locale formatter
 */
export function formatCurrency(amount: number, locale?: string): string {
  return formatLocaleCurrency(amount, locale)
}

/**
 * Provides concrete real-world human impact description based on donation tier & cause
 * Supports both Vietnamese ('vi') and English ('en')
 */
export function calculateEstimatedImpact(amount: number, category: string, lang = 'vi'): string {
  const isEn = lang.startsWith('en')

  if (amount <= 0) {
    return isEn
      ? 'Support frontline humanitarian response teams.'
      : 'Đồng hành hỗ trợ các đội cứu trợ tiền tuyến kịp thời.'
  }

  // Thống nhất tính toán theo mức tiền USD ($)
  const normAmount = amount

  switch (category) {
    case 'Clean Water':
    case 'Nước sạch':
      if (normAmount < 30) {
        return isEn
          ? 'Provides 3 months of emergency clean drinking water tablets for a family.'
          : 'Cung cấp 3 tháng viên lọc nước uống khẩn cấp cho 1 hộ gia đình.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Secures a high-capacity biosand water filtration kit for 2 households for 1 year.'
          : 'Trang bị bộ lọc nước sinh học cát thạch anh công suất cao cho 2 hộ gia đình trong 1 năm.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Funds community pipeline hardware providing clean water for 12 school children.'
          : 'Tài trợ đường ống dẫn nước sạch học đường cho 12 em học sinh vùng cao.'
      }
      return isEn
        ? 'Co-sponsors drilling equipment for a deep community solar borehole serving 450+ villagers.'
        : 'Đồng tài trợ giàn khoan giếng năng lượng mặt trời phục vụ hơn 450 bà con dân bản.'

    case 'Healthcare':
    case 'Y tế & Sức khỏe':
      if (normAmount < 30) {
        return isEn
          ? 'Supplies essential neonatal vitamins and triage kits for 5 newborns.'
          : 'Cung cấp vitamin sơ sinh thiết yếu và bộ kit sơ cứu cho 5 trẻ sơ sinh.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Funds full diagnostic lab work and antibiotics for 3 remote patients.'
          : 'Hỗ trợ chi phí xét nghiệm và kháng sinh điều trị cho 3 bệnh nhân vùng sâu.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Subsidizes a sight-restoring cataract surgery and post-op care.'
          : 'Tài trợ 1 ca phẫu thuật đục thủy tinh thể đem lại ánh sáng và chăm sóc hậu phẫu.'
      }
      return isEn
        ? 'Funds a mobile ultrasound diagnostic patrol reaching 40 expectant mothers in isolated valleys.'
        : 'Tài trợ chuyến xe siêu âm lưu động tiếp cận 40 thai phụ tại các thung lũng cô lập.'

    case 'Child Nutrition':
    case 'Dinh dưỡng trẻ em':
      if (normAmount < 30) {
        return isEn
          ? 'Provides 45 ready-to-use therapeutic food (RUTF) sachets for malnourished toddlers.'
          : 'Cung cấp 45 gói dinh dưỡng điều trị đặc biệt (RUTF) cho trẻ nhỏ suy dinh dưỡng.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Supplies 2 months of fortified school meal rations for 4 primary students.'
          : 'Tài trợ 2 tháng bữa ăn bán trú bổ dưỡng cho 4 em học sinh tiểu học.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Provides complete community micro-nutrition and health monitoring for 8 infants.'
          : 'Cung cấp vi chất dinh dưỡng toàn diện và theo dõi biểu đồ phát triển cho 8 trẻ em.'
      }
      return isEn
        ? 'Establishes a village hydroponic kitchen garden and seed bank feeding 15 families.'
        : 'Xây dựng vườn rau dinh dưỡng cộng đồng và ngân hàng hạt giống nuôi sống 15 gia đình.'

    case 'Education':
    case 'Giáo dục':
      if (normAmount < 30) {
        return isEn
          ? 'Provides textbooks, notebooks, and durable stationery for 3 students.'
          : 'Trao tặng sách giáo khoa, vở viết và đồ dùng học tập bền đẹp cho 3 học sinh nghèo.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Supplies a solar reading lamp and STEM workbook set for an off-grid learner.'
          : 'Trang bị đèn học năng lượng mặt trời và bộ sách khám phá khoa học cho học sinh vùng chưa có điện.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Funds one full academic term scholarship and uniform for a rural girl.'
          : 'Tài trợ học bổng trọn gói 1 học kỳ và đồng phục mới cho nữ sinh hiếu học.'
      }
      return isEn
        ? 'Equips a village learning hub with 2 solar digital tablets preloaded with curriculum.'
        : 'Trang bị 2 máy tính bảng học tập năng lượng mặt trời cài sẵn bài giảng số cho điểm trường bản xa.'

    case 'Crisis Relief':
    case 'Cứu trợ khẩn cấp':
      if (normAmount < 30) {
        return isEn
          ? 'Supplies emergency thermal survival blankets and water purification packs.'
          : 'Cung cấp chăn giữ nhiệt khẩn cấp và các gói lọc nước cho vùng lũ quét.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Funds a family emergency hygiene and first-aid survival kit.'
          : 'Cung cấp túi đồ sơ cứu sinh tồn và vệ sinh thiết yếu cho 1 hộ gia đình bị cô lập.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Provides temporary waterproof weather shelter materials and family cookstove.'
          : 'Trang bị bạt che chống thấm dột dựng lều tạm và bếp đun dã chiến cho người dân mất nhà cửa.'
      }
      return isEn
        ? 'Funds rapid logistics transport of 1 ton of emergency dry goods into isolated crisis zones.'
        : 'Tài trợ chi phí vận chuyển cơ động 1 tấn lương khô và nhu yếu phẩm vào rốn lũ chia cắt.'

    default: // Climate & Agriculture / Môi trường & Nông nghiệp
      if (normAmount < 30) {
        return isEn
          ? 'Plants 25 drought-resilient native seedlings with community forestry care.'
          : 'Ươm trồng 25 cây giống bản địa chịu hạn và giao khoán người dân chăm sóc gây rừng.'
      }
      if (normAmount < 75) {
        return isEn
          ? 'Supplies climate-adaptive drip irrigation tubing for a smallholder farmer.'
          : 'Lắp đặt hệ thống tưới nhỏ giọt tiết kiệm nước thích ứng biến đổi khí hậu cho 1 hộ nông dân.'
      }
      if (normAmount < 200) {
        return isEn
          ? 'Provides organic soil regeneration compost and beekeeping startup kits.'
          : 'Cung cấp phân bón vi sinh cải tạo đất thoái hóa và bộ tổ ong khởi nghiệp sinh kế.'
      }
      return isEn
        ? 'Restores 1 hectare of degraded riverbank buffer forest protecting local aquifers.'
        : 'Phục hồi 1 héc-ta rừng phòng hộ đầu nguồn bảo vệ mạch nước ngầm cho buôn làng.'
  }
}

/**
 * Calculates optional processing fee contribution (standard 3%)
 */
export function calculatePlatformFee(amount: number, coverFee: boolean): { fee: number; total: number } {
  if (amount <= 0 || isNaN(amount)) return { fee: 0, total: 0 }
  const fee = coverFee ? Math.round(amount * 0.03) : 0
  const total = amount + fee
  return { fee, total }
}

/**
 * Filters campaigns based on category, search text, and status
 */
export function filterCampaigns(
  campaigns: Campaign[],
  filters: { category?: string; search?: string; status?: string }
): Campaign[] {
  return campaigns.filter((c) => {
    if (
      filters.category &&
      filters.category.toLowerCase() !== 'all' &&
      filters.category.toLowerCase() !== 'tất cả' &&
      c.category.toLowerCase() !== filters.category.toLowerCase()
    ) {
      return false
    }
    if (
      filters.status &&
      filters.status.toLowerCase() !== 'all' &&
      c.status.toLowerCase() !== filters.status.toLowerCase()
    ) {
      return false
    }
    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.toLowerCase().trim()
      const matchTitle = c.title.toLowerCase().includes(q)
      const matchSubtitle = c.subtitle.toLowerCase().includes(q)
      const matchLocation = c.location.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
      const matchCategory = c.category.toLowerCase().includes(q)
      if (!matchTitle && !matchSubtitle && !matchLocation && !matchCategory) {
        return false
      }
    }
    return true
  })
}

/**
 * Filters donation transactions
 */
export function filterDonations(
  donations: Donation[],
  filters: { search?: string; status?: string; campaignId?: string }
): Donation[] {
  return donations.filter((d) => {
    if (filters.status && filters.status !== 'all' && d.status !== filters.status) {
      return false
    }
    if (filters.campaignId && filters.campaignId !== 'all' && d.campaignId !== filters.campaignId) {
      return false
    }
    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.toLowerCase().trim()
      const matchDonor = d.donorName.toLowerCase().includes(q)
      const matchCampaign = d.campaignTitle.toLowerCase().includes(q)
      const matchReceipt = d.receiptNumber.toLowerCase().includes(q)
      const matchEmail = d.donorEmail.toLowerCase().includes(q)
      if (!matchDonor && !matchCampaign && !matchReceipt && !matchEmail) {
        return false
      }
    }
    return true
  })
}

/**
 * Calculates aggregate dashboard stats from current donations & campaigns
 */
export function calculateDashboardStats(
  donations: Donation[],
  campaigns: Campaign[]
): DashboardStats {
  const completedOrRecurring = donations.filter((d) => d.status !== 'refunded')
  const totalRaised = completedOrRecurring.reduce((sum, d) => sum + d.amount, 0)
  const totalDonors = new Set(donations.map((d) => d.donorEmail)).size
  const averageDonation =
    completedOrRecurring.length > 0 ? Math.round(totalRaised / completedOrRecurring.length) : 0
  const activeCampaignsCount = campaigns.filter((c) => c.status === 'active').length

  return {
    totalRaised,
    totalDonors,
    averageDonation,
    activeCampaignsCount,
    monthlyGrowthRate: 14.8, // % growth vs previous period
    programAllocationRate: 88.4, // % going directly to field work
  }
}

/**
 * Generates CSV string for donation ledger export
 */
export function generateDonationsCsv(donations: Donation[]): string {
  const headers = [
    'Receipt #',
    'Date',
    'Donor Name',
    'Email',
    'Amount (USD)',
    'Fee Tip',
    'Total',
    'Frequency',
    'Payment Method',
    'Campaign',
    'Status',
  ]
  const rows = donations.map((d) => [
    `"${d.receiptNumber}"`,
    `"${d.date}"`,
    `"${d.donorName}"`,
    `"${d.donorEmail}"`,
    d.amount,
    d.tipAmount,
    d.totalAmount,
    `"${d.frequency}"`,
    `"${d.paymentMethod}"`,
    `"${d.campaignTitle.replace(/"/g, '""')}"`,
    `"${d.status}"`,
  ])
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
}
