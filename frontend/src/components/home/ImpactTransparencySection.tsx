import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Download, Landmark, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FINANCIAL_BREAKDOWN } from '@/data/initialCharityData'
import { ROUTES } from '@/routes/route-paths'

export const ImpactTransparencySection: React.FC = () => {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')

  const [activeTab, setActiveTab] = useState<'financials' | 'methodology' | 'audits'>('financials')
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null)

  const handleDownloadReport = (filename = 'Rooted_Together_2025_Audited_Financials.pdf') => {
    setDownloadNotice(
      isVi ? `Đã tải về tệp: ${filename}` : `${filename} downloaded successfully`
    )
    setTimeout(() => setDownloadNotice(null), 3500)
  }

  return (
    <section className="py-16 sm:py-24 bg-[#F5FBF3] dark:bg-[#121713] border-b border-[#DEC0B7] dark:border-[#2C362F] transition-colors" id="transparency">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-inter">
        
        {/* Editorial Section Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{isVi ? 'Minh Bạch & Trách Nhiệm Giải Trình' : 'Uncompromising Accountability'}</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#171D18] dark:text-[#ECF2EA] tracking-tight leading-tight">
            {isVi
              ? 'Từng đồng quyên góp chuyển hóa thành tác động thực địa được kiểm chứng.'
              : 'How your contribution transforms into verifiable field impact.'}
          </h2>
          <p className="text-base text-[#57423B] dark:text-[#A1B0A4] mt-3 leading-relaxed">
            {isVi
              ? 'Khác với các tổ chức từ thiện tiêu hao tới 40% cho chi phí văn phòng trung gian, chúng tôi duy trì cam kết tỷ lệ tài trợ trực tiếp từ 88% trở lên, được bảo chứng bởi các đợt kiểm toán độc lập hàng năm.'
              : 'Unlike traditional charities where up to 40% disappears into administrative overhead, we enforce a strict 88%+ direct-spend covenant backed by independent annual audits.'}
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex border-b border-[#DEC0B7] dark:border-[#2C362F] gap-4 sm:gap-8 text-xs sm:text-sm font-semibold mb-8 font-inter overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('financials')}
            className={`pb-3.5 transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap uppercase tracking-wider font-bold ${
              activeTab === 'financials'
                ? 'border-[#9F3C16] text-[#9F3C16] dark:text-[#FFB59C]'
                : 'border-transparent text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
            }`}
          >
            {isVi ? 'Mô Hình Phân Bổ Vốn' : 'Capital Allocation Model'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('methodology')}
            className={`pb-3.5 transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap uppercase tracking-wider font-bold ${
              activeTab === 'methodology'
                ? 'border-[#9F3C16] text-[#9F3C16] dark:text-[#FFB59C]'
                : 'border-transparent text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
            }`}
          >
            {isVi ? 'Quy Trình Thẩm Định 3 Bước' : '3-Stage Verification Pipeline'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audits')}
            className={`pb-3.5 transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap uppercase tracking-wider font-bold ${
              activeTab === 'audits'
                ? 'border-[#9F3C16] text-[#9F3C16] dark:text-[#FFB59C]'
                : 'border-transparent text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
            }`}
          >
            {isVi ? 'Hồ Sơ Kiểm Toán Công Khai' : 'Audited Public Filings'}
          </button>
        </div>

        {/* Tab 1: Financial Allocation */}
        {activeTab === 'financials' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {isVi ? 'Từng $1 quyên góp của bạn sẽ được sử dụng như thế nào?' : 'Where does every $1.00 go?'}
              </h3>
              <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                {isVi
                  ? 'Niềm tin bắt nguồn từ sự minh bạch tuyệt đối về tài chính. Chi phí vận hành được tối ưu hóa nhờ hạ tầng công nghệ số và phương thức mua sắm trực tiếp tại vùng dự án, loại bỏ các khâu trung gian tốn kém.'
                  : 'We believe trust is earned through radical fiscal clarity. Our overhead is minimized through lean digital tooling and direct regional procurement without multi-layered intermediary agencies.'}
              </p>

              {/* Allocation Progress Bars */}
              <div className="space-y-4 pt-2">
                {FINANCIAL_BREAKDOWN.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-[#171D18] dark:text-[#ECF2EA]">
                      <span>{item.label}</span>
                      <span className="font-bold text-[#3A674F] dark:text-[#BCEECF]">{item.percentage}%</span>
                    </div>
                    <div className="w-full h-3 bg-[#DEC0B7]/40 dark:bg-[#2C362F] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex items-center gap-3 text-xs text-[#57423B] dark:text-[#A1B0A4]">
                <ShieldCheck className="w-4 h-4 text-[#3A674F] dark:text-[#BCEECF]" />
                <span className="font-semibold text-[#3A674F] dark:text-[#BCEECF]">
                  {isVi ? 'Vượt trên tiêu chuẩn kiểm toán quốc tế BBB Wise Giving Alliance' : 'BBB Wise Giving Alliance Standards Surpassed'}
                </span>
              </div>
            </div>

            {/* Right Summary Card */}
            <div className="lg:col-span-5 bg-[#EFF5ED] dark:bg-[#1A221C] rounded-2xl p-6 sm:p-7 border border-[#DEC0B7] dark:border-[#2C362F] shadow-xs">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-[#3A674F] text-[#BCEECF]">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif text-base font-bold text-[#171D18] dark:text-[#ECF2EA]">
                    {isVi ? 'Tổ Chức Từ Thiện 501(c)(3)' : '501(c)(3) Public Charity'}
                  </h4>
                  <span className="text-[11px] text-[#57423B] dark:text-[#A1B0A4]">
                    {isVi ? 'Được miễn thuế theo luật pháp hiện hành' : 'Tax-Exempt Charitable Entity'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed mb-4">
                {isVi
                  ? 'Tổ chức thiện nguyện phi lợi nhuận hoạt động vì sự phát triển bền vững của cộng đồng yếu thế và người nghèo.'
                  : 'Recognized as a tax-exempt charitable organization dedicated to frontline human empowerment.'}
              </p>
              <div className="space-y-2.5 text-xs text-[#171D18] dark:text-[#ECF2EA] font-medium py-3 border-y border-[#DEC0B7] dark:border-[#2C362F]">
                <div className="flex justify-between">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{isVi ? 'Mã số định danh (EIN):' : 'Federal EIN:'}</span>
                  <span className="font-mono font-semibold">82-4190284</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{isVi ? 'Xếp hạng Guidestar:' : 'Guidestar Rating:'}</span>
                  <span className="text-[#3A674F] dark:text-[#BCEECF] font-bold">{isVi ? 'Platinum (Bạch Kim)' : 'Platinum (Highest)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{isVi ? 'Xác minh độc lập:' : 'Candid Verification:'}</span>
                  <span className="font-semibold">{isVi ? 'Thẩm định 10/2026' : 'Verified Oct 2026'}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadReport('Rooted_Together_2025_Audited_Financial_Statement.pdf')}
                className="mt-4 w-full py-2.5 px-3 bg-white dark:bg-[#202821] hover:bg-[#EFF5ED] dark:hover:bg-[#253026] text-[#171D18] dark:text-[#ECF2EA] text-xs font-semibold rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] transition-colors flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
              >
                <Download className="w-4 h-4 text-[#9F3C16]" />
                <span>{isVi ? 'Tải Báo Cáo Tài Chính Đã Kiểm Toán' : 'Download Audited Financial Statement'}</span>
              </button>
              {downloadNotice && (
                <div className="mt-2.5 text-center text-xs font-semibold text-[#224F39] dark:text-[#BCEECF] bg-[#BCEECF]/60 dark:bg-[#224F39]/50 py-1.5 px-2 rounded-lg border border-[#3A674F]/40">
                  ✓ {downloadNotice}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: 3-Stage Verification Pipeline */}
        {activeTab === 'methodology' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] space-y-3 shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-[#3A674F] text-[#BCEECF] font-bold flex items-center justify-center text-sm">
                01
              </div>
              <h4 className="font-serif text-base font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {isVi ? 'Thẩm Tra Thực Địa Ban Đầu' : 'Frontline Rigor & Due Diligence'}
              </h4>
              <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                {isVi
                  ? 'Trước khi bất kỳ chiến dịch nào được khởi động, các chuyên viên và kỹ sư của chúng tôi khảo sát địa chất, giấy phép y tế và thảo luận trực tiếp với chính quyền địa phương.'
                  : 'Before any cause is approved, hydrological surveys, medical licensing credentials, and community agreements are verified on-site.'}
              </p>
              <div className="text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF] flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#3A674F]" />
                <span>{isVi ? 'Thẩm định tiền khả thi 100%' : 'Pre-deployment vetting'}</span>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] space-y-3 shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-[#3A674F] text-[#BCEECF] font-bold flex items-center justify-center text-sm">
                02
              </div>
              <h4 className="font-serif text-base font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {isVi ? 'Giải Ngân Theo Cột Mốc Nghiệm Thu' : 'Milestone Tranche Disbursements'}
              </h4>
              <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                {isVi
                  ? 'Kinh phí không bao giờ được chuyển một lần toàn bộ. Tiền cứu trợ được giải ngân từng phần căn cứ theo hóa đơn vật tư, ảnh chụp GPS và tiến độ hoàn thành thực tế.'
                  : 'Capital is released in progressive phases based on documented contractor progress, material delivery bills, and GPS geotags.'}
              </p>
              <div className="text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF] flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#3A674F]" />
                <span>{isVi ? 'Bảo vệ nguồn vốn theo đợt' : 'Tranche release protection'}</span>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] space-y-3 shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-[#3A674F] text-[#BCEECF] font-bold flex items-center justify-center text-sm">
                03
              </div>
              <h4 className="font-serif text-base font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {isVi ? 'Giám Sát Vận Hành Hậu Kỳ' : 'Post-Completion Tests & Stewardship'}
              </h4>
              <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                {isVi
                  ? 'Sau khi công trình đưa vào sử dụng, đội ngũ tiếp tục đo lường mẫu nước định kỳ, theo dõi sức khỏe học sinh và hỗ trợ người dân tự bảo trì vận hành dài lâu.'
                  : 'Long after construction concludes, periodic microbiological tests, patient follow-up checks, and maintenance audits are performed.'}
              </p>
              <div className="text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF] flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#3A674F]" />
                <span>{isVi ? 'Đồng hành phát triển bền vững' : 'Long-term stewardship'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Audited Filings */}
        {activeTab === 'audits' && (
          <div className="bg-[#EFF5ED] dark:bg-[#1A221C] rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA]">
                  {isVi ? 'Hồ Sơ Pháp Lý & Báo Cáo Kiểm Toán Độc Lập' : 'Independent Public Filing Records'}
                </h4>
                <p className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                  {isVi ? 'Biểu mẫu IRS 990, Báo cáo CPA độc lập và Điều lệ Quản trị công khai' : 'IRS Form 990, Independent CPA Audit, and Public Registrations'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadReport('Rooted_Together_Complete_Audit_Dossier_2025.pdf')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9F3C16] hover:bg-[#BF542C] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer uppercase tracking-wider"
              >
                <Download className="w-4 h-4 text-white" />
                <span>{isVi ? 'Tải Toàn Bộ Hồ Sơ Kiểm Toán (PDF)' : 'Download Complete Audit (PDF)'}</span>
              </button>
            </div>

            <div className="divide-y divide-[#DEC0B7] dark:divide-[#2C362F] border-t border-[#DEC0B7] dark:border-[#2C362F]">
              <div className="py-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA] block font-serif">
                    {isVi ? 'Báo Cáo Thuế 2025 IRS Form 990 (Đầy đủ)' : '2025 IRS Form 990 (Full Return)'}
                  </span>
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">
                    {isVi ? 'Nộp ngày 15/05/2026 · Minh bạch ngân sách công' : 'Filed May 15, 2026 · Form 990 Public Disclosure'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('IRS_Form_990_2025.pdf')}
                  className="text-[#3A674F] dark:text-[#BCEECF] hover:text-[#9F3C16] font-semibold cursor-pointer uppercase text-[11px]"
                >
                  {isVi ? 'Tải PDF' : 'Download PDF'}
                </button>
              </div>

              <div className="py-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA] block font-serif">
                    {isVi ? 'Ý Kiến Kiểm Toán Độc Lập (KPMG / Miller LLP)' : "Independent Auditor's Report (KPMG / Miller LLP)"}
                  </span>
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">
                    {isVi ? 'Ý kiến chấp nhận toàn phần (Clean Unqualified Opinion)' : 'Clean Unqualified Opinion issued on Financial Statements'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('Independent_Auditor_Report_2025.pdf')}
                  className="text-[#3A674F] dark:text-[#BCEECF] hover:text-[#9F3C16] font-semibold cursor-pointer uppercase text-[11px]"
                >
                  {isVi ? 'Tải PDF' : 'Download PDF'}
                </button>
              </div>

              <div className="py-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA] block font-serif">
                    {isVi ? 'Quy Chế Chống Xung Đột Lợi Ích & Bảo Vệ Người Tố Giác' : 'Conflict of Interest & Whistleblower Policies'}
                  </span>
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">
                    {isVi ? 'Được Hội đồng Quản trị phê chuẩn đồng thuận 100%' : 'Adopted by Board of Directors · Unanimous Governance'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('Governance_Policies.pdf')}
                  className="text-[#3A674F] dark:text-[#BCEECF] hover:text-[#9F3C16] font-semibold cursor-pointer uppercase text-[11px]"
                >
                  {isVi ? 'Tải PDF' : 'Download PDF'}
                </button>
              </div>
            </div>

            {downloadNotice && (
              <div className="text-center text-xs font-semibold text-[#224F39] dark:text-[#BCEECF] bg-[#BCEECF]/60 dark:bg-[#224F39]/50 py-2 rounded-xl border border-[#3A674F]/40">
                ✓ {downloadNotice}
              </div>
            )}
          </div>
        )}

        <div className="text-center pt-10">
          <Link
            to={ROUTES.TRANSPARENCY}
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-white dark:bg-[#1A221C] hover:bg-[#EFF5ED] dark:hover:bg-[#202821] text-[#3A674F] dark:text-[#BCEECF] border border-[#3A674F] dark:border-[#BCEECF] text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-all"
          >
            <span>{isVi ? 'Xem Nhật Ký Giải Ngân & Hồ Sơ Kiểm Toán Độc Lập' : 'View Full Public Ledger & Independent Audits'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
