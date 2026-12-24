import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import { useAboutPagesQuery } from '@/pages/content/useContentQuery'
import {
  Heart,
  ShieldCheck,
  Scale,
  Sparkles,
  ArrowRight,
  Target,
  FileText,
} from 'lucide-react'
import {
  ImpactStatistics,
  WhyChooseUsSection,
} from '@/components/home'

interface Leader {
  name: string
  nameEn: string
  role: string
  roleEn: string
  bio: string
  bioEn: string
  avatar: string
}

const LEADERSHIP: Leader[] = [
  {
    name: 'TS. Nguyễn Hoài Nam',
    nameEn: 'Dr. Nam Hoai Nguyen',
    role: 'Chủ Tịch Hội Đồng Quản Trị',
    roleEn: 'Chairman of the Board',
    bio: '25 năm kinh nghiệm điều hành các chương trình phát triển cộng đồng tại Đông Nam Á.',
    bioEn: '25+ years directing regional development and grassroots humanitarian programmes across SE Asia.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Bà Elena Rostova',
    nameEn: 'Ms. Elena Rostova, CPA',
    role: 'Giám Đốc Kiểm Toán & Giám Sát Tài Chính',
    roleEn: 'Chief Audit & Fiduciary Officer',
    bio: 'Cựu kiểm toán viên cao cấp tại Deloitte, chuyên gia minh bạch tài chính các tổ chức phi lợi nhuận quốc tế.',
    bioEn: 'Former Senior Audit Manager at Deloitte specializing in non-profit fiduciary transparency.',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Bác Sĩ Lê Hoàng Phúc',
    nameEn: 'Dr. Phuc Hoang Le, MD',
    role: 'Trưởng Ban Điều Phối Cứu Trợ Y Tế',
    roleEn: 'Director of Emergency Medical Logistics',
    bio: 'Chuyên gia y tế công cộng, từng chỉ đạo nhiều đợt hỗ trợ y tế khẩn cấp trong các đợt thiên tai lớn.',
    bioEn: 'Public health specialist who directed numerous frontline medical relief operations during natural crises.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Bà Mai Phương Thảo',
    nameEn: 'Ms. Thao Phuong Mai',
    role: 'Giám Đốc Hợp Tác Đối Tác & Pháp Lý',
    roleEn: 'Director of Strategic Alliances',
    bio: 'Luật sư chuyên về luật tổ chức phi chính phủ và xây dựng liên minh tài trợ xã hội bền vững.',
    bioEn: 'Legal counsel specializing in NGO governance frameworks and multi-stakeholder philanthropic alliances.',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
  },
]

export function AboutPage() {
  const { t, i18n } = useTranslation(['pages', 'common'])
  const isVi = i18n.language?.startsWith('vi')

  // Các trang con About Us do Admin quản lý qua CMS (FR-04) — chỉ hiển thị trang đã công bố
  const { data: allAboutPages } = useAboutPagesQuery()
  const cmsPages = useMemo(() => {
    return (allAboutPages ?? []).filter((p: any) => p.isPublished)
  }, [allAboutPages])

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] transition-colors duration-500 font-inter">
      {/* 1. Header Banner */}
      <section className="border-b border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#151C17] py-16 px-4 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{t('about.manifestoBadge')}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {t('about.manifestoTitle')}
          </h1>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base sm:text-lg text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {t('about.manifestoDesc')}
          </p>
        </div>
      </section>

      {/* 2. Câu chuyện Sáng lập & Bản sắc */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#3A674F] bg-[#224F39] p-8 sm:p-10 text-white space-y-6 shadow-xl relative">
              <div className="w-14 h-14 rounded-2xl bg-[#3A674F] flex items-center justify-center text-[#BCEECF] shadow-sm">
                <Heart className="h-7 w-7 fill-[#BCEECF]" />
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-snug tracking-tight text-white">
                {t('about.quote')}
              </h2>

              <div className="h-0.5 w-20 bg-[#BCEECF]/60" />

              <p className="text-sm text-[#EFF5ED]/90 leading-relaxed italic">
                {t('about.quoteRole')}
              </p>

              <div className="pt-6 border-t border-[#3A674F] grid grid-cols-2 gap-4 text-center">
                <div className="bg-[#1B402E]/60 p-3.5 rounded-xl border border-[#3A674F]/50">
                  <div className="font-serif text-3xl font-bold text-[#FFB59C]">100%</div>
                  <div className="text-[11px] uppercase tracking-wider text-[#EFF5ED]/80 font-semibold mt-1">
                    {t('about.publicLedger')}
                  </div>
                </div>
                <div className="bg-[#1B402E]/60 p-3.5 rounded-xl border border-[#3A674F]/50">
                  <div className="font-serif text-3xl font-bold text-[#BCEECF]">88.4%</div>
                  <div className="text-[11px] uppercase tracking-wider text-[#EFF5ED]/80 font-semibold mt-1">
                    {t('about.directFieldRate')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5 text-[#224F39]" />
              <span>{t('about.threePillarsBadge')}</span>
            </div>

            <h3 className="font-serif text-3xl sm:text-4xl font-bold text-[#171D18] dark:text-[#ECF2EA] tracking-tight">
              {t('about.threePillarsTitle')}
            </h3>

            <p className="text-base text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
              {t('about.threePillarsDesc')}
            </p>

            <div className="space-y-4 pt-4">
              <div className="p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] shadow-xs flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#224F39]/30 flex items-center justify-center shrink-0 text-[#224F39] dark:text-[#BCEECF]">
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
                    {t('about.pillar1Title')}
                  </h4>
                  <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] mt-1 leading-relaxed">
                    {t('about.pillar1Desc')}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] shadow-xs flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#224F39]/30 flex items-center justify-center shrink-0 text-[#224F39] dark:text-[#BCEECF]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
                    {t('about.pillar2Title')}
                  </h4>
                  <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] mt-1 leading-relaxed">
                    {t('about.pillar2Desc')}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] shadow-xs flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#224F39]/30 flex items-center justify-center shrink-0 text-[#224F39] dark:text-[#BCEECF]">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
                    {t('about.pillar3Title')}
                  </h4>
                  <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] mt-1 leading-relaxed">
                    {t('about.pillar3Desc')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Hội Đồng Cố Vấn & Lãnh Đạo */}
      <section className="py-20 bg-[#EFF5ED] dark:bg-[#151C17] border-y border-[#DEC0B7] dark:border-[#2C362F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
              <span>{t('about.boardBadge')}</span>
            </div>
            <h3 className="font-serif text-3xl sm:text-4xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
              {t('about.boardTitle')}
            </h3>
            <p className="text-base text-[#57423B] dark:text-[#A1B0A4]">
              {t('about.boardDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {LEADERSHIP.map((leader, idx) => (
              <div
                key={idx}
                className="group rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] overflow-hidden shadow-xs hover:shadow-md transition-all hover:border-[#9F3C16]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                  <img
                    src={leader.avatar}
                    alt={isVi ? leader.name : leader.nameEn}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <div className="text-xs font-bold text-[#9F3C16] dark:text-[#FFB59C] uppercase tracking-wider">
                    {isVi ? leader.role : leader.roleEn}
                  </div>
                  <h4 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA]">
                    {isVi ? leader.name : leader.nameEn}
                  </h4>
                  <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed pt-1">
                    {isVi ? leader.bio : leader.bioEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Các trang con About Us từ CMS (FR-04) */}
      {cmsPages.length > 0 && (
        <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-b border-[#DEC0B7] dark:border-[#2C362F]">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('common:actions.view')}</span>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cmsPages.map((cmsPage: any) => (
              <Link
                key={cmsPage.slug}
                to={`${ROUTES.ABOUT}/${cmsPage.slug}`}
                className="group rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-5 shadow-xs hover:shadow-md hover:border-[#9F3C16] transition-all"
              >
                <p className="font-serif font-bold text-[#171D18] dark:text-[#ECF2EA] group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors">
                  {cmsPage.title}
                </p>
                <p className="mt-2 line-clamp-2 font-inter text-xs text-[#57423B] dark:text-[#A1B0A4]">
                  {cmsPage.content.replace(/\s+/g, ' ').slice(0, 120)}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF]">
                  {t('common:actions.view')} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Thống kê tác động */}
      <ImpactStatistics causesCount={6} ngosCount={4} programmesCount={8} />

      {/* 6. Khối cam kết khác biệt */}
      <WhyChooseUsSection />

      {/* 7. Kêu gọi hành động */}
      <section className="py-20 bg-[#224F39] text-white text-center border-t border-[#3A674F]">
        <div className="max-w-4xl mx-auto px-4 space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-[#3A674F] mx-auto flex items-center justify-center text-[#BCEECF] shadow-sm">
            <Sparkles className="w-7 h-7 text-[#BCEECF]" />
          </div>
          <h3 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {t('about.ctaTitle')}
          </h3>
          <p className="text-base text-[#EFF5ED]/90 max-w-2xl mx-auto leading-relaxed">
            {t('about.ctaDesc')}
          </p>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4 text-xs font-bold uppercase tracking-wider">
            <Link
              to={ROUTES.DONATE}
              className="px-8 py-3.5 bg-[#9F3C16] hover:bg-[#BF542C] text-white rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <Heart className="w-4 h-4 fill-white" />
              <span>{t('about.ctaDonate')}</span>
            </Link>
            <Link
              to={ROUTES.CAMPAIGNS}
              className="px-8 py-3.5 border border-[#BCEECF] text-[#BCEECF] hover:bg-[#3A674F] rounded-xl transition-all cursor-pointer"
            >
              {t('about.ctaCauses')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default AboutPage
