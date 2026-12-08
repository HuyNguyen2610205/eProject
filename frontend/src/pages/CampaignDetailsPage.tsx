import { useState, useMemo, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { useCauseDetailQuery } from '@/hooks/queries'
import { ROUTES } from '@/routes/route-paths'
import { useDonationModal } from '@/context/DonationModalContext'
import { Campaign } from '@/types/charity'
import { calculateProgress, formatCurrency } from '@/utils/charityCalculations'
import {
  isCampaignBeforeStart,
  isCampaignExpired,
  mapCauseToCampaignViewModel,
} from '@/utils/campaignAdapter'
import {
  MapPin,
  Users,
  Calendar,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Share2,
  Check,
  School,
  BookOpen,
  GraduationCap,
  BadgeDollarSign,
  Star,
  Heart,
  ChevronLeft,
} from 'lucide-react'

// Các mức đóng góp và tác động thực tế
const IMPACT_TIERS = [
  {
    amount: 10,
    titleEn: 'One hot meal',
    titleVi: 'Một bữa ăn dinh dưỡng',
    descEn: 'Ensures a student can focus on lessons without hunger.',
    descVi: 'Đảm bảo học sinh no bụng để tập trung hoàn toàn vào tiết học.',
  },
  {
    amount: 25,
    titleEn: 'School supplies',
    titleVi: 'Bộ đồ dùng học tập',
    descEn: 'A full backpack with notebooks, pencils, and a ruler.',
    descVi: 'Một chiếc ba lô đầy đủ vở viết, bút chì, thước kẻ và dụng cụ học tập.',
  },
  {
    amount: 50,
    titleEn: 'One week of meals',
    titleVi: 'Dinh dưỡng cả tuần',
    descEn: "Supports a child's entire family with nutritious dry goods.",
    descVi: 'Cung cấp lương thực khô và thực phẩm dinh dưỡng cả tuần cho gia đình em.',
  },
  {
    amount: 100,
    titleEn: 'Monthly support',
    titleVi: 'Học bổng theo tháng',
    descEn: 'Covers extra tutoring and learning materials for one child.',
    descVi: 'Trang trải chi phí phụ đạo, sách tham khảo và sinh hoạt phí cho 1 học sinh.',
  },
  {
    amount: 250,
    titleEn: 'Classroom furnishing',
    titleVi: 'Bàn ghế lớp học chuẩn',
    descEn: 'Hand-crafted wooden desks and benches for a row of students.',
    descVi: 'Trang bị trọn bộ bàn ghế gỗ chất lượng cao cho một dãy học sinh.',
  },
  {
    amount: 500,
    titleEn: 'Operational costs',
    titleVi: 'Duy trì trường lớp cả năm',
    descEn: 'Sustainability funding for local maintenance staff for one year.',
    descVi: 'Kinh phí bảo trì cơ sở vật chất, điện năng lượng mặt trời trong 1 năm.',
  },
]

export function CampaignDetailsPage() {
  const { idOrSlug } = useParams<{ idOrSlug?: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')
  const { campaigns, refreshCampaigns } = useDonationModal()

  const [copied, setCopied] = useState(false)
  const [selectedTier, setSelectedTier] = useState<number | null>(null)
  const { data: liveCauseDetail, isError: isCauseDetailError } = useCauseDetailQuery(idOrSlug)

  useEffect(() => {
    void refreshCampaigns()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [idOrSlug, refreshCampaigns])

  // Tìm campaign theo id hoặc slug; không fallback về campaigns[0] khi Backend báo 404/không public
  const matchedLocalCampaign = useMemo<Campaign | null>(() => {
    if (!idOrSlug) return campaigns[0] ?? null
    return (
      campaigns.find(
        (c) =>
          c.id.toLowerCase() === idOrSlug.toLowerCase() ||
          c.slug?.toLowerCase() === idOrSlug.toLowerCase() ||
          c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === idOrSlug.toLowerCase()
      ) ?? null
    )
  }, [campaigns, idOrSlug])

  const campaign = useMemo<Campaign | null>(() => {
    if (isCauseDetailError) return null
    if (liveCauseDetail) {
      return mapCauseToCampaignViewModel(liveCauseDetail)
    }
    return matchedLocalCampaign
  }, [isCauseDetailError, liveCauseDetail, matchedLocalCampaign])

  // Lấy 2 chiến dịch liên quan (đặt trước early return để đảm bảo thứ tự React Hooks)
  const relatedCampaigns = useMemo(() => {
    if (!campaign) return []
    return campaigns.filter((c) => c.id !== campaign.id).slice(0, 2)
  }, [campaigns, campaign])

  if (!campaign) {
    return (
      <div className="min-h-screen bg-cream text-ink font-sans flex items-center justify-center px-6 py-24 dark:bg-[#121713] dark:text-[#ECF2EA]">
        <div className="max-w-md text-center space-y-4">
          <h1 className="serif text-3xl font-bold">
            {isVi ? 'Không tìm thấy chiến dịch' : 'Campaign Not Found'}
          </h1>
          <p className="text-sm text-ink/70 dark:text-[#ECF2EA]/70">
            {isVi
              ? 'Chiến dịch này không tồn tại, chưa được phê duyệt hoặc đang tạm ngừng tiếp nhận quyên góp.'
              : 'This campaign does not exist, is awaiting approval, or is currently inactive.'}
          </p>
          <Link
            to={ROUTES.CAMPAIGNS}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest/90 transition"
          >
            <ChevronLeft className="h-4 w-4" />
            {isVi ? 'Quay lại danh sách chiến dịch' : 'Back to Campaigns'}
          </Link>
        </div>
      </div>
    )
  }

  const progress = calculateProgress(campaign.raisedAmount, campaign.goalAmount)

  const handleShare = (platform?: 'twitter' | 'facebook') => {
    const url = window.location.href
    const title = `${campaign.title} — Rooted Together`

    if (platform === 'twitter') {
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
        '_blank',
        'width=600,height=400'
      )
      return
    }

    if (platform === 'facebook') {
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
        '_blank',
        'width=600,height=400'
      )
      return
    }

    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleDonate = (amount?: number) => {
    if (!campaign) return
    if (isCampaignBeforeStart(campaign.startDate)) {
      toast.error(isVi ? 'Chiến dịch chưa đến ngày bắt đầu nhận quyên góp.' : 'This campaign has not started yet.')
      return
    }
    if (isCampaignExpired(campaign.endDate) || campaign.status !== 'active') {
      toast.error(isVi ? 'Chiến dịch đã kết thúc hoặc tạm ngừng nhận quyên góp.' : 'This campaign is closed for donations.')
      return
    }
    const targetAmount = amount || 50
    if (!isAuthenticated) {
      toast.info(isVi ? 'Vui lòng đăng nhập hoặc tạo tài khoản để ủng hộ chiến dịch.' : 'Please sign in or create an account to donate.')
      navigate(ROUTES.LOGIN, {
        state: {
          from: {
            pathname: ROUTES.DONATE,
            search: `?causeId=${campaign.id}&amount=${targetAmount}`,
          },
        },
      })
      return
    }
    navigate(`${ROUTES.DONATE}?causeId=${campaign.id}&amount=${targetAmount}`)
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans pb-24 dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors duration-300">
      
      {/* 1. Hero Section với ảnh nền lớn và thông số cốt lõi */}
      <section className="relative h-[480px] md:h-[600px] overflow-hidden">
        <img
          src={campaign.coverImage || '/classroom-library.jpg'}
          alt={campaign.title}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            const target = e.currentTarget as HTMLImageElement
            if (!target.src.includes('classroom-library.jpg')) {
              target.src = '/classroom-library.jpg'
            }
          }}
        />
        
        {/* Lớp gradient tối giúp văn bản màu trắng nổi bật */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/50 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 py-12 md:py-16 px-6 lg:px-10">
          <div className="max-w-7xl mx-auto">
            {/* Breadcrumb quay lại */}
            <div className="mb-4">
              <Link
                to={ROUTES.CAMPAIGNS}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white transition uppercase tracking-wider"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{isVi ? 'Quay lại danh sách chiến dịch' : 'All Campaigns'}</span>
              </Link>
            </div>

            {/* Badges: Danh mục & Địa điểm */}
            <div className="flex flex-wrap items-center gap-3 md:gap-4 mb-4">
              <span className="px-3 py-1 rounded-full bg-forest text-white text-xs font-bold uppercase tracking-wider shadow-sm">
                {campaign.category}
              </span>
              <span className="flex items-center gap-1.5 text-white/90 text-sm font-medium">
                <MapPin className="w-4 h-4 text-earth" />
                <span>{campaign.location}, {campaign.country}</span>
              </span>
            </div>

            {/* Tiêu đề chính */}
            <h1 className="serif text-3xl sm:text-4xl md:text-6xl text-white max-w-4xl leading-[1.1] rise font-bold">
              {campaign.title}: {isVi ? 'Kiến tạo tương lai tươi sáng.' : 'Building bright futures.'}
            </h1>

            {/* Thanh thông số nhanh */}
            <div className="mt-8 flex flex-wrap items-center gap-6 sm:gap-10 text-white/85">
              <div>
                <p className="text-2xl sm:text-3xl serif text-white font-bold">{progress}%</p>
                <p className="text-xs uppercase tracking-widest text-white/60">
                  {isVi ? 'Đạt mục tiêu' : 'Funded'}
                </p>
              </div>

              <div className="w-px h-10 bg-white/20 hidden sm:block" />

              <div>
                <p className="text-2xl sm:text-3xl serif text-white font-bold">
                  {formatCurrency(campaign.raisedAmount, isVi ? 'vi' : 'en')}
                </p>
                <p className="text-xs uppercase tracking-widest text-white/60">
                  {isVi ? 'Trên mục tiêu' : 'Raised of'} {formatCurrency(campaign.goalAmount, isVi ? 'vi' : 'en')}
                </p>
              </div>

              <div className="w-px h-10 bg-white/20 hidden sm:block" />

              <div>
                <p className="text-2xl sm:text-3xl serif text-white font-bold">
                  {campaign.donorsCount}
                </p>
                <p className="text-xs uppercase tracking-widest text-white/60">
                  {isVi ? 'Nhà hảo tâm' : 'Active Donors'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Main Content Layout (Grid 2 cột) */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-20">
        <div className="grid lg:grid-cols-[1fr_400px] gap-12 lg:gap-16 items-start">
          
          {/* Cột trái: Câu chuyện, Mục tiêu cụ thể, Tác động & Hình ảnh thực địa */}
          <div className="space-y-16">
            
            {/* Story */}
            <section id="story">
              <h2 className="serif text-3xl font-bold mb-6 text-ink dark:text-cream">
                {isVi ? 'Câu chuyện thực địa' : 'The Story'}
              </h2>
              <div className="prose dark:prose-invert text-ink/80 dark:text-cream/80 leading-relaxed space-y-4 text-base sm:text-lg font-normal">
                <p>
                  {isVi
                    ? 'Tại các điểm trường vùng cao và nông thôn, nhiều em nhỏ hàng ngày phải học tập trong những phòng học tạm bợ, thiếu thốn ánh sáng và không đủ che chắn trước mưa gió rét mướt. Sự thiếu hụt cơ sở vật chất không chỉ gây ảnh hưởng lớn tới sức khỏe của các em mà còn là rào cản lớn ngăn cản niềm vui đến trường.'
                    : "In underserved rural communities, many children are forced to study under the shade of trees or in dilapidated structures that offer little protection from the elements. This lack of proper infrastructure isn't just a comfort issue—it's a significant barrier to consistent learning."}
                </p>
                <p>
                  {isVi
                    ? 'Rooted Together cùng cộng đồng địa phương, các thầy cô giáo và đội ngũ tình nguyện viên chung tay xây dựng các phòng học khang trang, kiên cố và thân thiện với môi trường. Đây không chỉ là những bức tường gạch ngói đơn thuần, mà là ngôi nhà tri thức ấm áp, trang bị đầy đủ bàn ghế, ánh sáng và đồ dùng học tập để chắp cánh cho những ước mơ của các em bay xa.'
                    : 'Rooted Together is partnering with local village elders and construction teams to build three new, sustainable classrooms for the Sunshine Primary School. These aren’t just walls and a roof; they are safe havens equipped with desks, lighting, and ventilation that create an environment where dreams can finally take root.'}
                </p>
              </div>
            </section>

            {/* What we'll accomplish */}
            <section id="accomplishments" className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-xs border border-sage/70 dark:border-white/10">
              <h3 className="serif text-2xl font-bold mb-8 text-ink dark:text-cream">
                {isVi ? 'Những điều chúng ta cùng kiến tạo' : "What we'll accomplish"}
              </h3>
              <div className="grid md:grid-cols-2 gap-8">
                <div className="flex gap-4">
                  <span className="w-11 h-11 rounded-xl bg-sage dark:bg-white/10 text-forest dark:text-leaf grid place-items-center shrink-0 shadow-2xs">
                    <School className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-bold mb-1 text-ink dark:text-cream text-base">
                      {isVi ? '3 Phòng học kiên cố' : '3 Modern Classrooms'}
                    </h4>
                    <p className="text-sm text-ink/65 dark:text-cream/65 leading-relaxed font-normal">
                      {isVi
                        ? 'Xây dựng bền vững, cách nhiệt tốt, sử dụng vật liệu thân thiện và an toàn.'
                        : 'Eco-friendly construction using local materials.'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <span className="w-11 h-11 rounded-xl bg-sage dark:bg-white/10 text-forest dark:text-leaf grid place-items-center shrink-0 shadow-2xs">
                    <Users className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-bold mb-1 text-ink dark:text-cream text-base">
                      {isVi ? 'Hơn 500 Học sinh' : '500+ Students'}
                    </h4>
                    <p className="text-sm text-ink/65 dark:text-cream/65 leading-relaxed font-normal">
                      {isVi
                        ? 'Mang lại không gian sinh hoạt, đọc sách và học tập an toàn mỗi ngày.'
                        : 'Providing a safe daily environment for all grades.'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <span className="w-11 h-11 rounded-xl bg-sage dark:bg-white/10 text-forest dark:text-leaf grid place-items-center shrink-0 shadow-2xs">
                    <BookOpen className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-bold mb-1 text-ink dark:text-cream text-base">
                      {isVi ? 'Tủ sách & Dụng cụ học tập' : 'Educational Resources'}
                    </h4>
                    <p className="text-sm text-ink/65 dark:text-cream/65 leading-relaxed font-normal">
                      {isVi
                        ? 'Tủ sách phong phú với hàng nghìn đầu sách truyện và thiết bị khoa học.'
                        : 'Full sets of textbooks and science supplies for all ages.'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <span className="w-11 h-11 rounded-xl bg-sage dark:bg-white/10 text-forest dark:text-leaf grid place-items-center shrink-0 shadow-2xs">
                    <GraduationCap className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-bold mb-1 text-ink dark:text-cream text-base">
                      {isVi ? 'Đồng hành cùng giáo viên' : 'Teacher Training'}
                    </h4>
                    <p className="text-sm text-ink/65 dark:text-cream/65 leading-relaxed font-normal">
                      {isVi
                        ? 'Tổ chức các buổi tập huấn chuyên môn và trang bị giáo cụ giảng dạy hiện đại.'
                        : 'Annual professional development workshops.'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Your Gift In Action (Impact Tiers) */}
            <section id="impact">
              <h2 className="serif text-3xl font-bold mb-8 text-ink dark:text-cream">
                {isVi ? 'Ý nghĩa từng phần quà của bạn' : 'Your Gift In Action'}
              </h2>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
                {IMPACT_TIERS.map((tier) => {
                  const isSelected = selectedTier === tier.amount
                  return (
                    <div
                      key={tier.amount}
                      onClick={() => {
                        setSelectedTier(tier.amount)
                        handleDonate(tier.amount)
                      }}
                      className={`group rounded-2xl p-6 border transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-forest/10 border-forest shadow-md ring-2 ring-forest/30'
                          : 'bg-sage/40 dark:bg-white/5 border-sage dark:border-white/10 hover:border-forest/50 hover:bg-sage/60 dark:hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <p className="serif text-3xl font-bold text-forest dark:text-leaf">
                          ${tier.amount}
                        </p>
                        <p className="text-sm font-semibold mt-2 text-ink dark:text-cream">
                          {isVi ? tier.titleVi : tier.titleEn}
                        </p>
                        <p className="text-xs text-ink/60 dark:text-cream/60 mt-1 leading-relaxed font-normal">
                          {isVi ? tier.descVi : tier.descEn}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-forest/15 flex items-center justify-between text-xs font-semibold text-forest dark:text-leaf">
                        <span>{isVi ? 'Ủng hộ mức này' : 'Select tier'}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Funding Allocation */}
            <section id="allocation">
              <h2 className="serif text-3xl font-bold mb-8 text-ink dark:text-cream">
                {isVi ? 'Phân bổ nguồn quỹ' : 'Funding Allocation'}
              </h2>
              <div className="space-y-6">
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between text-sm font-semibold">
                    <span className="text-ink dark:text-cream">
                      {isVi ? 'Xây dựng & Vật liệu kiên cố' : 'Infrastructure & Building Materials'}
                    </span>
                    <span className="text-forest dark:text-leaf font-bold">40%</span>
                  </div>
                  <div className="w-full h-3 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-forest rounded-full w-[40%] transition-all duration-700" />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between text-sm font-semibold">
                    <span className="text-ink dark:text-cream">
                      {isVi ? 'Hỗ trợ giáo viên & Giáo cụ' : 'Teaching Staff & Personnel'}
                    </span>
                    <span className="text-forest dark:text-leaf font-bold">35%</span>
                  </div>
                  <div className="w-full h-3 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-leaf rounded-full w-[35%] transition-all duration-700" />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between text-sm font-semibold">
                    <span className="text-ink dark:text-cream">
                      {isVi ? 'Chương trình phát triển cộng đồng' : 'Direct Community Programs'}
                    </span>
                    <span className="text-forest dark:text-leaf font-bold">25%</span>
                  </div>
                  <div className="w-full h-3 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-earth rounded-full w-[25%] transition-all duration-700" />
                  </div>
                </div>
              </div>
            </section>

            {/* In the field (Gallery) */}
            <section id="gallery">
              <h2 className="serif text-3xl font-bold mb-8 text-ink dark:text-cream">
                {isVi ? 'Hình ảnh thực địa' : 'In the field'}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <img
                  src="/classroom-library.jpg"
                  className="w-full h-44 object-cover rounded-2xl shadow-xs border border-sage/60 dark:border-white/10 hover:scale-[1.02] transition-transform duration-300"
                  alt="Classroom library with books"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.src = '/hero-background.jpg'
                  }}
                />
                <img
                  src="/hero-background.jpg"
                  className="w-full h-44 object-cover rounded-2xl shadow-xs border border-sage/60 dark:border-white/10 hover:scale-[1.02] transition-transform duration-300"
                  alt="Children smiling together"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.src = '/classroom-library.jpg'
                  }}
                />
                <img
                  src="https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=600&q=80"
                  className="w-full h-44 object-cover rounded-2xl shadow-xs border border-sage/60 dark:border-white/10 hover:scale-[1.02] transition-transform duration-300"
                  alt="Students in classroom"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.src = '/classroom-library.jpg'
                  }}
                />
              </div>
            </section>
          </div>

          {/* Cột phải: Sticky Aside với Thống kê & Nút quyên góp */}
          <aside className="space-y-8 lg:sticky lg:top-24">
            
            {/* Campaign Progress Card */}
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-sage/80 dark:border-white/10">
              <h3 className="serif text-2xl font-bold mb-6 text-ink dark:text-cream">
                {isVi ? 'Tiến độ chiến dịch' : 'Campaign Progress'}
              </h3>
              
              <div className="flex justify-between items-end mb-4">
                <p className="text-3xl font-bold text-ink dark:text-cream serif">
                  {formatCurrency(campaign.raisedAmount, isVi ? 'vi' : 'en')}
                </p>
                <p className="text-sm text-ink/50 dark:text-cream/50">
                  {isVi ? 'Mục tiêu' : 'Goal'}: {formatCurrency(campaign.goalAmount, isVi ? 'vi' : 'en')}
                </p>
              </div>

              {/* Progress bar */}
              <div className="w-full h-3.5 bg-sage dark:bg-white/10 rounded-full mb-6 overflow-hidden">
                <div
                  className="h-full bg-forest rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(progress, 100)}%` }}
                />
              </div>

              {/* Thống kê hỗ trợ */}
              <div className="space-y-4 mb-8">
                <div className="flex items-center gap-3 text-sm text-ink/80 dark:text-cream/80">
                  <Users className="w-4 h-4 text-forest dark:text-leaf shrink-0" />
                  <span className="font-medium">
                    {campaign.donorsCount} {isVi ? 'Người ủng hộ' : 'Supporters'}
                  </span>
                </div>
                
                <div className="flex items-center gap-3 text-sm text-ink/80 dark:text-cream/80">
                  <Calendar className="w-4 h-4 text-forest dark:text-leaf shrink-0" />
                  <span className="font-medium">
                    {campaign.daysLeft} {isVi ? 'Ngày còn lại' : 'Days Left'}
                  </span>
                </div>
                
                <div className="flex items-center gap-3 text-sm text-ink/80 dark:text-cream/80">
                  <CheckCircle2 className="w-4 h-4 text-forest dark:text-leaf shrink-0" />
                  <span className="font-medium">
                    {isVi ? 'Báo cáo giải ngân minh bạch' : 'Verified Tax-Deductible'}
                  </span>
                </div>
              </div>

              {/* Nút Quyên góp chính */}
              <button
                id="cta-donate-campaign-btn"
                type="button"
                onClick={() => handleDonate()}
                className="w-full py-4 rounded-full bg-forest text-white font-bold text-center flex items-center justify-center gap-2 hover:bg-ink transition shadow-lg shadow-forest/20 mb-4 cursor-pointer"
              >
                <Heart className="w-4 h-4 fill-white" />
                <span>{isVi ? 'Quyên góp cho chiến dịch này' : 'Donate to this campaign'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Nút Chia sẻ mạng xã hội */}
              <div className="flex items-center gap-2.5">
                <button
                  id="share-twitter-btn"
                  type="button"
                  onClick={() => handleShare('twitter')}
                  className="flex-1 py-2.5 rounded-xl border border-ink/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-cream dark:hover:bg-white/10 transition cursor-pointer text-ink/80 dark:text-cream/80"
                >
                  Tweet
                </button>
                <button
                  id="share-facebook-btn"
                  type="button"
                  onClick={() => handleShare('facebook')}
                  className="flex-1 py-2.5 rounded-xl border border-ink/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-cream dark:hover:bg-white/10 transition cursor-pointer text-ink/80 dark:text-cream/80"
                >
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => handleShare()}
                  className="px-3 py-2.5 rounded-xl border border-ink/10 dark:border-white/10 text-xs font-bold flex items-center justify-center hover:bg-cream dark:hover:bg-white/10 transition cursor-pointer text-forest dark:text-leaf"
                  title={isVi ? 'Sao chép liên kết' : 'Copy link'}
                >
                  {copied ? <Check className="w-4 h-4 text-forest" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Corporate Matching Box */}
            <div className="rounded-3xl bg-forest p-8 text-white shadow-md">
              <BadgeDollarSign className="w-10 h-10 text-earth mb-4" />
              <h4 className="serif text-xl font-bold mb-3">
                {isVi ? 'Chương trình Doanh nghiệp đồng hành' : 'Corporate Matching'}
              </h4>
              <p className="text-sm text-white/75 leading-relaxed mb-6 font-normal">
                {isVi
                  ? 'Nhiều doanh nghiệp và tổ chức đối tác có chính sách nhân đôi số tiền quyên góp của nhân viên. Hãy liên hệ với chúng tôi để nhân rộng yêu thương.'
                  : 'Does your employer match donations? Check if you can double your impact for Sunshine Primary School.'}
              </p>
              <Link
                id="matching-gift-link"
                to={ROUTES.PARTNERS}
                className="text-xs font-bold uppercase tracking-widest border-b border-earth pb-1 text-earth hover:text-white hover:border-white transition"
              >
                {isVi ? 'Tìm hiểu chương trình đối tác' : 'Find your company'}
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* 3. Stories of Impact / Voices from the classroom */}
      <section className="bg-white dark:bg-[#151C17] py-20 lg:py-24 border-y border-sage/60 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
              {isVi ? 'Tiếng nói từ thực tế' : 'Stories of impact'}
            </p>
            <h2 className="serif text-3xl sm:text-4xl font-bold mt-3 text-ink dark:text-cream">
              {isVi ? 'Lời chia sẻ từ lớp học vùng cao' : 'Voices from the classroom'}
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Testimonial 1 */}
            <figure className="rounded-3xl bg-cream dark:bg-[#1A231E] p-8 sm:p-10 flex flex-col justify-between border border-sage/50 dark:border-white/5 shadow-2xs">
              <div>
                <div className="flex gap-1 text-earth mb-6">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <blockquote className="serif text-xl sm:text-2xl leading-relaxed text-ink dark:text-cream font-medium">
                  {isVi
                    ? '“Trước đây khi chưa có phòng học mới, các thầy cô và học sinh thường xuyên phải học trong cảnh dột nát mỗi khi mùa mưa tới. Hôm nay các em đã có bàn ghế mới, có tủ sách sáng sủa. Ánh mắt rạng ngời và tự tin của các em là món quà vô giá nhất đối với chúng tôi.”'
                    : '"Before Rooted Together, our children were learning in the rain. Today, they have a library and desks. The confidence in their eyes is the greatest gift."'}
                </blockquote>
              </div>
              
              <figcaption className="mt-8 flex items-center gap-4 pt-6 border-t border-sage/60 dark:border-white/10">
                <img
                  src="https://i.pravatar.cc/100?img=41"
                  className="w-12 h-12 rounded-full object-cover border-2 border-forest"
                  alt="Teacher portrait"
                />
                <div>
                  <p className="font-bold text-ink dark:text-cream">
                    {isVi ? 'Thầy Kwamboka' : 'Mr. Kwamboka'}
                  </p>
                  <p className="text-xs text-ink/55 dark:text-cream/55">
                    {isVi ? 'Hiệu trưởng, Trường Tiểu Học Sunshine' : 'Head Teacher, Sunshine Primary'}
                  </p>
                </div>
              </figcaption>
            </figure>

            {/* Testimonial 2 */}
            <figure className="rounded-3xl bg-cream dark:bg-[#1A231E] p-8 sm:p-10 flex flex-col justify-between border border-sage/50 dark:border-white/5 shadow-2xs">
              <div>
                <div className="flex gap-1 text-earth mb-6">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <blockquote className="serif text-xl sm:text-2xl leading-relaxed text-ink dark:text-cream font-medium">
                  {isVi
                    ? '“Ước mơ sau này của em là trở thành một bác sĩ để chăm sóc sức khỏe cho bà con bản làng. Giờ đây được học trong lớp học ấm áp và có nhiều sách hay, em cảm thấy mình sẽ làm được. Con xin cảm ơn các cô chú rất nhiều ạ.”'
                    : '"I want to be a doctor one day. Now that I have a proper classroom and books, I feel like I can actually reach that dream. Thank you for believing in us."'}
                </blockquote>
              </div>
              
              <figcaption className="mt-8 flex items-center gap-4 pt-6 border-t border-sage/60 dark:border-white/10">
                <img
                  src="https://i.pravatar.cc/100?img=16"
                  className="w-12 h-12 rounded-full object-cover border-2 border-forest"
                  alt="Student portrait"
                />
                <div>
                  <p className="font-bold text-ink dark:text-cream">
                    {isVi ? 'Em Juma, 11 tuổi' : 'Juma, Age 11'}
                  </p>
                  <p className="text-xs text-ink/55 dark:text-cream/55">
                    {isVi ? 'Học sinh Lớp 4' : '4th Grade Student'}
                  </p>
                </div>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 4. Explore more ways to help (Các chiến dịch liên quan) */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-24">
        <div className="flex items-center justify-between mb-12">
          <h2 className="serif text-3xl font-bold text-ink dark:text-cream">
            {isVi ? 'Các chiến dịch đồng hành khác' : 'Explore more ways to help'}
          </h2>
          <Link
            id="view-all-link"
            to={ROUTES.CAMPAIGNS}
            className="text-forest dark:text-leaf font-bold text-sm flex items-center gap-2 hover:text-ink dark:hover:text-cream transition"
          >
            <span>{isVi ? 'Xem tất cả chiến dịch' : 'View all campaigns'}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {relatedCampaigns.map((relCamp) => {
            const relProgress = calculateProgress(relCamp.raisedAmount, relCamp.goalAmount)
            return (
              <article
                key={relCamp.id}
                className="group rounded-3xl overflow-hidden bg-white dark:bg-[#1A231E] shadow-sm border border-sage/70 dark:border-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="h-64 overflow-hidden relative">
                    <img
                      src={relCamp.coverImage}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      alt={relCamp.title}
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement
                        target.src = '/hero-background.jpg'
                      }}
                    />
                    <div className="absolute top-4 left-4">
                      <span className="px-3 py-1 rounded-full bg-white/95 text-forest text-xs font-bold uppercase tracking-wider shadow-xs">
                        {relCamp.category}
                      </span>
                    </div>
                  </div>

                  <div className="p-8">
                    <h3 className="serif text-2xl font-bold mb-3 text-ink dark:text-cream group-hover:text-forest transition-colors">
                      <Link to={`/campaigns/${relCamp.slug || relCamp.id}`}>
                        {relCamp.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-ink/65 dark:text-cream/65 mb-6 line-clamp-2 font-normal leading-relaxed">
                      {relCamp.subtitle || relCamp.story}
                    </p>
                    
                    <div className="flex items-center justify-between gap-4">
                      <div className="w-2/3 h-2 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-forest rounded-full transition-all duration-700"
                          style={{ width: `${Math.min(relProgress, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-forest dark:text-leaf whitespace-nowrap">
                        {relProgress}% {isVi ? 'đạt' : 'funded'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-8 pb-8">
                  <Link
                    to={`/campaigns/${relCamp.slug || relCamp.id}`}
                    className="inline-flex items-center gap-2 text-forest dark:text-leaf font-bold text-sm hover:underline"
                  >
                    <span>{isVi ? 'Tìm hiểu chi tiết' : 'Learn more'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
export default CampaignDetailsPage
