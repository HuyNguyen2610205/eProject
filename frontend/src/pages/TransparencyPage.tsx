import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import {
  FileText,
  Download,
  Layers,
  Sparkles,
  CheckCircle2,
  Heart,
} from 'lucide-react'
import { ImpactTransparencySection } from '@/components/home'

interface Tranche {
  code: string
  campaignVi: string
  campaignEn: string
  beneficiary: string
  phase: string
  phaseEn: string
  amount: string
  date: string
  status: string
  statusEn: string
}

interface AuditReport {
  year: string
  titleVi: string
  titleEn: string
  auditor: string
  date: string
  opinionVi: string
  opinionEn: string
  fileSize: string
}

const RECENT_TRANCHES: Tranche[] = [
  {
    code: 'TR-2026-089',
    campaignVi: 'Hệ Thống Lọc Nước Sạch Trường Học Mường Lát',
    campaignEn: 'Muong Lat School Clean Water Filtration System',
    beneficiary: 'Điểm trường Mầm non & Tiểu học Trung Lý',
    phase: 'Nghiệm thu Giai đoạn 2 (Hoàn thành lắp đặt & xét nghiệm vi sinh)',
    phaseEn: 'Milestone 2 (Installation completed & microbiological test passed)',
    amount: '$18,400',
    date: '04/04/2026',
    status: 'Đã giải ngân & nghiệm thu',
    statusEn: 'Verified & Cleared',
  },
  {
    code: 'TR-2026-088',
    campaignVi: 'Trạm Y Tế Lưu Động Vùng Lũ Tây Nguyên',
    campaignEn: 'Central Highlands Mobile Flood Medical Clinic',
    beneficiary: 'Bà con huyện Krông Nô, Đắk Nông',
    phase: 'Cấp phát thuốc thiết yếu & khám sàng lọc 450 hộ dân',
    phaseEn: 'Essential medicine dispatch & screening for 450 families',
    amount: '$12,650',
    date: '01/04/2026',
    status: 'Đã giải ngân & nghiệm thu',
    statusEn: 'Verified & Cleared',
  },
  {
    code: 'TR-2026-087',
    campaignVi: 'Bữa Ăn Dinh Dưỡng Vùng Cao Năm Học 2025-2026',
    campaignEn: 'Highland Nutrition School Meals 2025-2026',
    beneficiary: '320 học sinh bán trú xã Tà Tổng, Lai Châu',
    phase: 'Nghiệm thu lương thực & thực phẩm tươi Đợt 4',
    phaseEn: 'Food supply verification & fresh produce dispatch Tranche 4',
    amount: '$24,200',
    date: '28/03/2026',
    status: 'Đã giải ngân & nghiệm thu',
    statusEn: 'Verified & Cleared',
  },
  {
    code: 'TR-2026-086',
    campaignVi: 'Xây Dựng Cầu Dân Sinh Vượt Lũ Bản Khe Cát',
    campaignEn: 'Khe Cat Rural Flood Relief Footbridge',
    beneficiary: 'Cộng đồng bản Khe Cát, Quảng Trị',
    phase: 'Nghiệm thu phần móng & trụ cầu chịu lực',
    phaseEn: 'Foundation & reinforced pillar milestone verification',
    amount: '$31,500',
    date: '22/03/2026',
    status: 'Đã giải ngân & nghiệm thu',
    statusEn: 'Verified & Cleared',
  },
]

const AUDIT_REPORTS: AuditReport[] = [
  {
    year: '2025',
    titleVi: 'Báo Cáo Kiểm Toán Độc Lập Thường Niên Năm 2025',
    titleEn: 'Annual Independent Fiduciary Audit Report 2025',
    auditor: 'Deloitte Vietnam / CPA Accredited',
    date: '15/01/2026',
    opinionVi: 'Ý kiến chấp nhận toàn phần (Unqualified Opinion) — Không có sai lệch trọng yếu.',
    opinionEn: 'Unqualified Audit Opinion — Zero material discrepancies found.',
    fileSize: '4.8 MB',
  },
  {
    year: '2024',
    titleVi: 'Báo Cáo Kiểm Toán Độc Lập Thường Niên Năm 2024',
    titleEn: 'Annual Independent Fiduciary Audit Report 2024',
    auditor: 'KPMG Advisory Vietnam',
    date: '20/01/2025',
    opinionVi: 'Ý kiến chấp nhận toàn phần — 100% dòng tiền quyên góp khớp hồ sơ ngân hàng.',
    opinionEn: 'Unqualified Audit Opinion — 100% bank flow reconciliation verified.',
    fileSize: '5.2 MB',
  },
  {
    year: '2023',
    titleVi: 'Báo Cáo Thẩm Định Tác Động & Hiệu Quả Giải Ngân Thực Địa',
    titleEn: 'Field Disbursement Impact & Milestone Evaluation Report',
    auditor: 'PwC Social Impact Assessment Group',
    date: '10/02/2024',
    opinionVi: 'Đạt chuẩn minh bạch cấp độ tối cao (Tier 1 Transparency Compliance).',
    opinionEn: 'Awarded Tier 1 Highest Transparency Compliance Accreditation.',
    fileSize: '6.1 MB',
  },
]

export function TransparencyPage() {
  const { t, i18n } = useTranslation(['pages', 'common'])
  const isVi = i18n.language?.startsWith('vi')

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] transition-colors duration-500 font-inter">
      {/* 1. Header Banner */}
      <section className="border-b border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#151C17] py-16 px-4 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{t('transparency.heroBadge')}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {t('transparency.heroTitle')}
          </h1>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base sm:text-lg text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {t('transparency.heroDesc')}
          </p>
        </div>
      </section>

      {/* 2. Biểu đồ phân bổ 88.4% chi phí trực tiếp */}
      <ImpactTransparencySection />

      {/* 3. Bảng Giải Ngân Gần Nhất (Recent Tranches) */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DEC0B7] dark:border-[#2C362F] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase text-[#3A674F] dark:text-[#BCEECF] tracking-wider mb-2">
                <Layers className="w-4 h-4" />
                <span>{t('transparency.ledgerBadge')}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {t('transparency.ledgerTitle')}
              </h2>
            </div>
            <div className="text-xs font-semibold text-[#57423B] dark:text-[#A1B0A4]">
              {t('transparency.ledgerRealtime')}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#EFF5ED] dark:bg-[#151C17] text-xs font-bold uppercase tracking-wider text-[#171D18] dark:text-[#ECF2EA] border-b border-[#DEC0B7] dark:border-[#2C362F]">
                <tr>
                  <th className="py-4 px-6">{t('transparency.table.tranche')}</th>
                  <th className="py-4 px-6">{t('transparency.table.campaign')}</th>
                  <th className="py-4 px-6">{t('transparency.table.milestone')}</th>
                  <th className="py-4 px-6">{t('transparency.table.amount')}</th>
                  <th className="py-4 px-6">{t('transparency.table.date')}</th>
                  <th className="py-4 px-6 text-center">{t('transparency.table.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEC0B7] dark:divide-[#2C362F]">
                {RECENT_TRANCHES.map((tranche, idx) => (
                  <tr key={idx} className="hover:bg-[#EFF5ED]/40 dark:hover:bg-[#202821] transition-colors">
                    <td className="py-4 px-6 font-mono text-xs font-bold text-[#3A674F] dark:text-[#BCEECF]">
                      {tranche.code}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-serif font-bold text-[#171D18] dark:text-[#ECF2EA]">
                        {isVi ? tranche.campaignVi : tranche.campaignEn}
                      </div>
                      <div className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                        {tranche.beneficiary}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-xs text-[#57423B] dark:text-[#A1B0A4]">
                      {isVi ? tranche.phase : tranche.phaseEn}
                    </td>
                    <td className="py-4 px-6 font-serif font-bold text-[#9F3C16] dark:text-[#FFB59C]">
                      {tranche.amount}
                    </td>
                    <td className="py-4 px-6 text-xs text-[#57423B] dark:text-[#A1B0A4]">
                      {tranche.date}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#BCEECF] text-[#224F39] text-xs font-bold rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#224F39]" />
                        <span>{isVi ? tranche.status : tranche.statusEn}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. Hồ sơ Kiểm toán Độc lập & Tải Báo cáo */}
      <section className="py-20 bg-[#EFF5ED] dark:bg-[#151C17] border-t border-[#DEC0B7] dark:border-[#2C362F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
              <span>{t('transparency.auditsBadge')}</span>
            </div>
            <h3 className="font-serif text-3xl sm:text-4xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
              {t('transparency.auditsTitle')}
            </h3>
            <p className="text-base text-[#57423B] dark:text-[#A1B0A4]">
              {t('transparency.auditsDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {AUDIT_REPORTS.map((rpt, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 space-y-4 shadow-xs hover:shadow-md transition-shadow relative"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
                    <FileText className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 bg-[#EFF5ED] dark:bg-[#202821] rounded-md text-[#57423B] dark:text-[#A1B0A4]">
                    {rpt.fileSize}
                  </span>
                </div>

                <div className="space-y-1">
                  <h4 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA] leading-snug">
                    {isVi ? rpt.titleVi : rpt.titleEn}
                  </h4>
                  <p className="text-xs text-[#3A674F] dark:text-[#BCEECF] font-semibold">
                    {rpt.auditor}
                  </p>
                </div>

                <div className="space-y-1.5 text-xs text-[#57423B] dark:text-[#A1B0A4] pt-2 border-t border-[#DEC0B7]/60 dark:border-[#2C362F]">
                  <div className="flex items-center justify-between">
                    <span>{t('transparency.issuedDate')}:</span>
                    <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{rpt.date}</span>
                  </div>
                  <div>
                    <span>{t('transparency.opinion')}:</span>
                    <p className="font-semibold text-[#224F39] dark:text-[#BCEECF] mt-0.5 italic">
                      {isVi ? rpt.opinionVi : rpt.opinionEn}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => alert((isVi ? 'Tải tệp: ' : 'Downloading: ') + (isVi ? rpt.titleVi : rpt.titleEn))}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#3A674F] text-[#224F39] dark:text-[#BCEECF] hover:bg-[#224F39] hover:text-white transition-all text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t('transparency.downloadPdf')}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Kêu gọi hành động */}
      <section className="py-20 bg-[#224F39] text-white text-center border-t border-[#3A674F]">
        <div className="max-w-4xl mx-auto px-4 space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-[#3A674F] mx-auto flex items-center justify-center text-[#BCEECF] shadow-sm">
            <Heart className="w-7 h-7 fill-[#BCEECF] text-[#BCEECF]" />
          </div>
          <h3 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {t('transparency.ctaTitle')}
          </h3>
          <p className="text-base text-[#EFF5ED]/90 max-w-2xl mx-auto leading-relaxed">
            {t('transparency.ctaDesc')}
          </p>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4 text-xs font-bold uppercase tracking-wider">
            <Link
              to={ROUTES.DONATE}
              className="px-8 py-3.5 bg-[#9F3C16] hover:bg-[#BF542C] text-white rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <Heart className="w-4 h-4 fill-white" />
              <span>{t('transparency.ctaDonate')}</span>
            </Link>
            <Link
              to={ROUTES.DONATION_TRACK}
              className="px-8 py-3.5 border border-[#BCEECF] text-[#BCEECF] hover:bg-[#3A674F] rounded-xl transition-all cursor-pointer"
            >
              {isVi ? 'Tra cứu giao dịch' : 'Track Donation'}
            </Link>
            <Link
              to={ROUTES.CAMPAIGNS}
              className="px-8 py-3.5 border border-[#BCEECF] text-[#BCEECF] hover:bg-[#3A674F] rounded-xl transition-all cursor-pointer"
            >
              {t('transparency.ctaCauses')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default TransparencyPage
