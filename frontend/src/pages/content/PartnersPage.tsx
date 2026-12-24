import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import { useNgosQuery, usePartnersQuery } from '@/pages/content/useContentQuery'
import { ErrorState } from '@/components/common/ErrorState'
import {
  Building2,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  Award,
  Search,
  Sparkles,
} from 'lucide-react'

export function PartnersPage() {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')

  const ngoQuery = useNgosQuery()
  const sponsorQuery = usePartnersQuery()
  const [searchTerm, setSearchTerm] = useState('')
  const keyword = searchTerm.trim().toLowerCase()
  const matchesSearch = (entry: { name: string; description?: string | null }) =>
    entry.name.toLowerCase().includes(keyword) || entry.description?.toLowerCase().includes(keyword)
  const filteredNgos = (ngoQuery.data ?? []).filter(matchesSearch)
  const sponsors = (sponsorQuery.data ?? []).filter(matchesSearch)

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] transition-colors duration-500 font-inter pb-20">
      {/* 1. Header Banner */}
      <section className="border-b border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#151C17] py-16 px-4 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{isVi ? 'Mạng lưới đối tác' : 'Partner network'}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {isVi ? 'Đối tác tài trợ và tổ chức NGO' : 'Sponsors and NGO partners'}
          </h1>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base sm:text-lg text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {isVi
              ? 'Tìm đối tác tài trợ và các tổ chức phi chính phủ triển khai chương trình.'
              : 'Find sponsoring partners and the NGOs that deliver programmes.'}
          </p>

          <div className="pt-4 max-w-md mx-auto">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#57423B] dark:text-[#A1B0A4]" />
              <input
                type="search"
                aria-label={isVi ? 'Tìm đối tác tài trợ và NGO' : 'Search sponsors and NGOs'}
                placeholder={isVi ? 'Tìm kiếm theo tên tổ chức đối tác...' : 'Search partners by name...'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#1A221C] pl-10 pr-4 py-2.5 text-sm text-[#171D18] dark:text-[#ECF2EA] shadow-xs focus:border-[#9F3C16] focus:outline-none focus:ring-1 focus:ring-[#9F3C16]"
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="sponsors-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <h2 id="sponsors-heading" className="mb-6 font-serif text-2xl font-bold">
          {isVi ? 'Đối tác tài trợ' : 'Sponsoring partners'}
        </h2>
        {sponsorQuery.isLoading ? (
          <p role="status">{isVi ? 'Đang tải đối tác tài trợ…' : 'Loading sponsoring partners…'}</p>
        ) : sponsorQuery.isError ? (
          <ErrorState message={isVi ? 'Không thể tải danh sách đối tác tài trợ.' : 'Unable to load sponsoring partners.'} onRetry={() => void sponsorQuery.refetch()} />
        ) : sponsors.length === 0 ? (
          <p>{sponsorQuery.data?.length
            ? (isVi ? 'Không tìm thấy đối tác tài trợ phù hợp.' : 'No matching sponsoring partners.')
            : (isVi ? 'Chưa có đối tác tài trợ.' : 'No sponsoring partners yet.')}</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sponsors.map(partner => (
              <li key={partner.id} className="flex items-start gap-4 rounded-2xl border border-[#DEC0B7] bg-white p-6 dark:border-[#2C362F] dark:bg-[#1A221C]">
                <img src={partner.logoUrl} alt={partner.name} loading="lazy" width={64} height={64} className="h-16 w-16 shrink-0 object-contain" />
                <div className="min-w-0 space-y-2 break-words">
                  <h3 className="font-serif text-lg font-bold">{partner.name}</h3>
                  {partner.description && <p className="text-sm">{partner.description}</p>}
                  {partner.website && /^https?:\/\//i.test(partner.website) && (
                    <a href={partner.website} target="_blank" rel="noreferrer" className="text-sm underline">
                      {isVi ? 'Website của ' : 'Website of '}{partner.name}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Tiêu chuẩn Thẩm định 3 Bước */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-b border-[#DEC0B7] dark:border-[#2C362F]">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{isVi ? 'Quy Chuẩn Tuyển Chọn' : 'Due Diligence Framework'}</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
            {isVi ? 'Bộ Tiêu Chí Đối Tác Không Thỏa Hiệp' : 'Strict Partner Onboarding Standards'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] space-y-3 shadow-xs hover:border-[#9F3C16] hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? '1. Tư Cách Pháp Nhân Tối Thiểu 3 Năm' : '1. Minimum 3-Year Legal Track Record'}
            </h3>
            <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
              {isVi
                ? 'Được cấp phép hoạt động phi lợi nhuận hợp pháp bởi các cơ quan có thẩm quyền và có báo cáo hoạt động thường niên không gián đoạn.'
                : 'Fully accredited non-profit entity with clean compliance records and active status.'}
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] space-y-3 shadow-xs hover:border-[#9F3C16] hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? '2. Báo Cáo Tài Chính Được Kiểm Toán' : '2. Annual Independent Audit Report'}
            </h3>
            <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
              {isVi
                ? 'Bắt buộc nộp báo cáo tài chính độc lập theo chuẩn kế toán phi lợi nhuận, không có bất kỳ khoản chi mập mờ nào.'
                : 'Mandatory audited balance sheets with zero tolerance for unverified line items.'}
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] space-y-3 shadow-xs hover:border-[#9F3C16] hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? '3. Nghiệm Thu Giải Ngân Thực Địa' : '3. On-Site Tranche Verification'}
            </h3>
            <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
              {isVi
                ? 'Cam kết phối hợp với giám sát viên để kiểm tra tiến độ, chụp ảnh tọa độ GPS và phỏng vấn trực tiếp người thụ hưởng.'
                : 'Full willingness to accommodate unexpected spot audits and geo-tagged progress reports.'}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Danh sách Tổ Chức Đối Tác */}
      <section aria-labelledby="ngos-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 id="ngos-heading" className="font-serif text-2xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? 'Tổ chức phi chính phủ (NGO)' : 'NGO partners'}
            </h2>
            <div className="text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF]">
              {filteredNgos.length} {isVi ? 'đối tác xác thực' : 'verified partners'}
            </div>
          </div>

          {ngoQuery.isLoading ? (
            <p role="status">{isVi ? 'Đang tải danh sách NGO…' : 'Loading NGOs…'}</p>
          ) : ngoQuery.isError ? (
            <ErrorState message={isVi ? 'Không thể tải danh sách NGO.' : 'Unable to load NGO partners.'} onRetry={() => void ngoQuery.refetch()} />
          ) : filteredNgos.length === 0 ? (
            <p>{ngoQuery.data?.length
              ? (isVi ? 'Không tìm thấy NGO phù hợp.' : 'No matching NGO partners.')
              : (isVi ? 'Chưa có tổ chức NGO.' : 'No NGO partners yet.')}</p>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredNgos.map((ngo) => (
              <div
                key={ngo.id}
                className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 sm:p-8 flex flex-col sm:flex-row gap-6 shadow-xs hover:shadow-md transition-all group hover:border-[#9F3C16]"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#EFF5ED] dark:bg-[#202821] overflow-hidden shrink-0 border border-[#DEC0B7] dark:border-[#2C362F] mx-auto sm:mx-0">
                  <img
                    src={ngo.logoUrl || 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=300&q=80'}
                    alt={ngo.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>

                <div className="flex-1 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#224F39] bg-[#BCEECF] px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-[#224F39]" />
                        <span>{isVi ? 'Đã Thẩm Định' : 'Verified'}</span>
                      </span>
                      <span className="text-xs text-[#3A674F] dark:text-[#BCEECF] font-semibold">
                        {ngo.totalProgrammesCount} {isVi ? 'chiến dịch chung' : 'joint projects'}
                      </span>
                    </div>

                    <h3 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors">
                      {ngo.name}
                    </h3>
                  </div>

                  <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                    {ngo.description}
                  </p>

                  <div className="space-y-1 text-xs text-[#57423B] dark:text-[#A1B0A4] border-t border-[#DEC0B7] dark:border-[#2C362F] pt-3">
                    {ngo.address && (
                      <div className="truncate">
                        <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{isVi ? 'Trụ sở: ' : 'HQ: '}</span>
                        {ngo.address}
                      </div>
                    )}
                    {ngo.phone && (
                      <div>
                        <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{isVi ? 'Hotline: ' : 'Tel: '}</span>
                        <span className="font-mono">{ngo.phone}</span>
                      </div>
                    )}
                  </div>

                  {ngo.website && (
                    <div className="pt-2">
                      <a
                        href={ngo.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF] hover:text-[#9F3C16] transition-colors"
                      >
                        <span>{isVi ? 'Ghé thăm Website đối tác' : 'Visit Official Portal'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      </section>

      {/* 4. Khối kêu gọi liên kết tổ chức */}
      <section className="mt-16 py-16 bg-[#EFF5ED] dark:bg-[#151C17] border-y border-[#DEC0B7] dark:border-[#2C362F] text-center">
        <div className="max-w-3xl mx-auto px-4 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#3A674F] text-[#BCEECF] mx-auto flex items-center justify-center shadow-xs">
            <Building2 className="w-6 h-6 text-[#BCEECF]" />
          </div>
          <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
            {isVi ? 'Bạn Là Một Tổ Chức Phi Chính Phủ (NGO)?' : 'Are You an Accredited NGO?'}
          </h3>
          <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] max-w-xl mx-auto leading-relaxed">
            {isVi
              ? 'Hãy tham gia cùng chúng tôi để tiếp cận nguồn lực tài trợ minh bạch từ hàng triệu nhà hảo tâm trong và ngoài nước.'
              : 'Join our alliance to receive milestone-backed funding and transparent logistics support for your field missions.'}
          </p>
          <div className="pt-2">
            <Link
              to={ROUTES.CONTACT}
              className="inline-flex items-center gap-2 px-7 py-3 bg-[#9F3C16] hover:bg-[#BF542C] text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-all"
            >
              <span>{isVi ? 'Đăng Ký Hồ Sơ Đối Tác' : 'Apply for Partnership'}</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
