import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/context/useAuth'
import { useCauseDetailQuery } from '@/pages/campaigns/useCampaignEditor'
import { ROUTES } from '@/routes/route-paths'
import { useDonationModal } from '@/context/DonationModalContext'
import axios from 'axios'
import { ErrorState } from '@/components/common/ErrorState'
import { calculateProgress, formatCurrency } from '@/utils/charityCalculations'
import {
  isCampaignBeforeStart,
  isCampaignExpired,
  mapCauseToCampaignViewModel,
} from '@/campaigns/campaignAdapter'
import {
  MapPin,
  Users,
  Calendar,
  ArrowRight,
  ArrowUpRight,
  Share2,
  Check,
  Heart,
  ChevronLeft,
} from 'lucide-react'

const GIFT_AMOUNTS = [10, 25, 50, 100, 250, 500]
export function CampaignDetailsPage() {
  const { idOrSlug } = useParams<{ idOrSlug?: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')
  const { campaigns } = useDonationModal()
  const [copied, setCopied] = useState(false)
  const [manualLink, setManualLink] = useState('')
  const detail = useCauseDetailQuery(idOrSlug)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (detail.isPending) {
    return <p className="py-24 text-center" role="status">{isVi ? 'Đang tải chiến dịch…' : 'Loading campaign…'}</p>
  }
  if (detail.isError && !(axios.isAxiosError(detail.error) && detail.error.response?.status === 404)) {
    return <ErrorState
      message={isVi ? 'Không thể tải thông tin chiến dịch.' : 'Unable to load campaign details.'}
      onRetry={() => void detail.refetch()}
    />
  }
  const campaign = detail.isSuccess && detail.data ? mapCauseToCampaignViewModel(detail.data, i18n.language) : null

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

  const relatedCampaigns = campaigns.filter(c => c.id !== campaign.id).slice(0, 2)
  const progress = calculateProgress(campaign.raisedAmount, campaign.goalAmount)
  const accepting = campaign.status === 'active'
  const availability = campaign.status === 'paused'
    ? (isVi ? 'Chiến dịch đang tạm dừng nhận quyên góp.' : 'Donations for this campaign are paused.')
    : campaign.status === 'upcoming'
    ? (isVi ? 'Chiến dịch chưa bắt đầu.' : 'This campaign has not started yet.')
    : (isVi ? 'Chiến dịch đã ngừng nhận quyên góp.' : 'This campaign is closed for donations.')

  const handleShare = async (platform?: 'twitter' | 'facebook') => {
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

    setCopied(false)
    try {
      await navigator.clipboard.writeText(url)
      setManualLink('')
      setCopied(true)
    } catch {
      setManualLink(url)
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
                <span>{campaign.location === campaign.country ? campaign.location : [campaign.location, campaign.country].join(', ')}</span>
              </span>
            </div>

            {/* Tiêu đề chính */}
            <h1 className="serif text-3xl sm:text-4xl md:text-6xl text-white max-w-4xl leading-[1.1] rise font-bold">
              {campaign.title}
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

          <div className="space-y-16">

            {campaign.story.trim() && (
              <section id="story">
                <h2 className="serif text-3xl font-bold mb-6">
                  {isVi ? 'Câu chuyện chiến dịch' : 'The Story'}
                </h2>
                <p className="whitespace-pre-line break-words leading-relaxed sm:text-lg">{campaign.story}</p>
              </section>
            )}

            {accepting && (
              <section>
                <h2 className="serif text-3xl font-bold mb-6">
                  {isVi ? 'Chọn mức quyên góp' : 'Choose a donation amount'}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {GIFT_AMOUNTS.map(amount => (
                    <button key={amount} type="button" onClick={() => handleDonate(amount)}
                      className="rounded-2xl border border-sage/70 bg-white p-5 font-bold text-xl text-forest hover:bg-sage/20 dark:bg-[#1A231E] dark:text-cream">
                      ${amount}
                    </button>
                  ))}
                </div>
              </section>
            )}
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

                {campaign.endDate && accepting && (
                  <div className="flex items-center gap-3 text-sm">
                    <Calendar className="w-4 h-4 text-forest dark:text-leaf shrink-0" />
                    <span>{campaign.daysLeft} {isVi ? 'Ngày còn lại' : 'Days Left'}</span>
                  </div>
                )}
              </div>

              {/* Nút Quyên góp chính */}
              <button
                id="cta-donate-campaign-btn"
                type="button"
                disabled={!accepting}
                onClick={() => handleDonate()}
                className="w-full py-4 rounded-full bg-forest text-white font-bold text-center flex items-center justify-center gap-2 hover:bg-ink transition shadow-lg shadow-forest/20 mb-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Heart className="w-4 h-4 fill-white" />
                <span>{accepting ? (isVi ? 'Quyên góp cho chiến dịch này' : 'Donate to this campaign') : availability}</span>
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
              {manualLink === window.location.href && (
                <div role="alert" className="mt-4 text-sm">
                  {isVi ? 'Không thể tự sao chép. Hãy sao chép liên kết bên dưới.' : 'Unable to copy automatically. Copy the link below.'}
                  <input readOnly value={manualLink} onFocus={e => e.target.select()}
                    aria-label={isVi ? 'Liên kết chiến dịch' : 'Campaign link'}
                    className="mt-2 w-full rounded-lg border p-2" />
                </div>
              )}
            </div>
          </aside>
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
