import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  Award,
  CheckCircle2,
  DollarSign,
  Utensils,
  GraduationCap,
  PlusCircle,
  Printer,
  Loader2,
  Heart,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiClient } from '@/services/apiClient'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/routes/route-paths'

interface PhilanthropistImpactSummary {
  totalDonatedAmount: number
  successfulDonationsCount: number
  estimatedMealsDelivered: number
  estimatedChildrenSupported: number
  certificateCode: string
  donorName: string
  donorEmail: string
  verifiedAt: string
  sponsoredCampaignsCount: number
}

export function PhilanthropistHubPage() {
  const { user } = useAuth()
  const [impact, setImpact] = useState<PhilanthropistImpactSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Certificate Modal State
  const [showCertModal, setShowCertModal] = useState(false)

  // Propose Campaign Modal State
  const [showProposeModal, setShowProposeModal] = useState(false)
  const [campaignName, setCampaignName] = useState('')
  const [campaignDesc, setCampaignDesc] = useState('')
  const [campaignImage, setCampaignImage] = useState('')
  const [isSubmittingCampaign, setIsSubmittingCampaign] = useState(false)

  const fetchImpactSummary = async () => {
    setIsLoading(true)
    try {
      const res = await apiClient.get<{ success: boolean; data: PhilanthropistImpactSummary }>(
        '/donations/philanthropist/impact-summary'
      )
      if (res.data?.success) {
        setImpact(res.data.data)
      }
    } catch (err) {
      console.error('Lỗi tải báo cáo tác động:', err)
      toast.error('Không thể tải báo cáo tác động từ cơ sở dữ liệu.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchImpactSummary()
  }, [])

  const handleProposeCampaign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!campaignName.trim() || !campaignDesc.trim()) {
      toast.error('Vui lòng điền đầy đủ tiêu đề và mô tả chiến dịch.')
      return
    }

    setIsSubmittingCampaign(true)
    try {
      const res = await apiClient.post('/donations/campaigns', {
        name: campaignName.trim(),
        description: campaignDesc.trim(),
        imageUrl: campaignImage.trim() || undefined,
        isActive: false,
      })

      if (res.data?.success) {
        toast.success(
          res.data.message || 'Đề xuất chiến dịch đã được gửi và đang chờ Admin phê duyệt trước khi công khai.'
        )
        setShowProposeModal(false)
        setCampaignName('')
        setCampaignDesc('')
        setCampaignImage('')
        fetchImpactSummary()
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể gửi đề xuất chiến dịch.'
      toast.error(msg)
    } finally {
      setIsSubmittingCampaign(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans pb-24 dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-10">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-semibold text-earth">
          <Link to={ROUTES.HOME} className="hover:underline">Trang chủ</Link>
          <span>/</span>
          <Link to={ROUTES.PROFILE} className="hover:underline">Hồ sơ cá nhân</Link>
          <span>/</span>
          <span className="text-forest font-bold">Không gian Nhà từ thiện</span>
        </div>

        {/* Hero Section */}
        <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#1A3326] to-forest text-white p-8 sm:p-12 overflow-hidden shadow-warm">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider mb-4 border border-amber-400/30">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Nhà Từ Thiện Đồng Hành • Verified Partner</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                Không Gian Tác Động & Vinh Danh
              </h1>
              <p className="text-xs sm:text-sm text-white/80 mt-3 font-normal leading-relaxed">
                Chào mừng <span className="font-bold text-amber-300">{impact?.donorName || user?.fullName || 'Quý nhà hảo tâm'}</span>! Toàn bộ số liệu dưới đây được đối soát trực tiếp từ sổ cái quyên góp minh bạch của hệ thống.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowCertModal(true)}
                className="px-6 py-3 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4 text-amber-100" />
                <span>Chứng Nhận Danh Dự</span>
              </button>

              <button
                type="button"
                onClick={() => setShowProposeModal(true)}
                className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs uppercase tracking-wider transition flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-amber-300" />
                <span>Đề Xuất Chiến Dịch</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 Reconciled Impact Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                Báo Cáo Tác Động Đối Soát
              </h2>
              <p className="text-xs text-ink/60 dark:text-cream/60 mt-0.5">
                Dữ liệu thời gian thực được xác minh từ các giao dịch quyên góp thành công.
              </p>
            </div>

            {impact?.certificateCode && (
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-xl bg-forest/10 dark:bg-forest/20 text-forest dark:text-leaf border border-forest/20">
                Mã xác thực: {impact.certificateCode}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="py-16 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-ink/5 dark:border-white/10">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
              <p className="text-xs text-ink/60 dark:text-cream/60">Đang đối soát dữ liệu tác động từ cơ sở dữ liệu...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Card 1: Total Contributed */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 grid place-items-center mb-4">
                  <DollarSign className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  Tổng Nguồn Vốn Đóng Góp
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  ${(impact?.totalDonatedAmount ?? 0).toLocaleString()}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{impact?.successfulDonationsCount ?? 0} lần quyên góp thành công</span>
                </p>
              </div>

              {/* Card 2: Meals Delivered */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 grid place-items-center mb-4">
                  <Utensils className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  Suất Ăn Dinh Dưỡng
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {(impact?.estimatedMealsDelivered ?? 0).toLocaleString()}
                </p>
                <p className="text-[11px] text-ink/50 dark:text-cream/50 mt-2">
                  Định mức $2.5 / bữa ăn dinh dưỡng học đường
                </p>
              </div>

              {/* Card 3: Children Supported */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 grid place-items-center mb-4">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  Trẻ Em Được Bảo Trợ
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {(impact?.estimatedChildrenSupported ?? 0).toLocaleString()}
                </p>
                <p className="text-[11px] text-ink/50 dark:text-cream/50 mt-2">
                  Định mức $25.0 / trẻ em trang bị dụng cụ học tập
                </p>
              </div>

              {/* Card 4: Campaigns Sponsored */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 grid place-items-center mb-4">
                  <Heart className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  Chiến Dịch Đồng Hành
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {impact?.sponsoredCampaignsCount ?? 0}
                </p>
                <p className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold mt-2">
                  Đồng hành & bảo trợ mục tiêu thiện nguyện
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Certificate Modal */}
        {showCertModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative w-full max-w-2xl bg-[#FCFAF7] dark:bg-[#18201A] rounded-3xl p-8 sm:p-12 border-4 border-amber-300/80 dark:border-amber-700 shadow-2xl text-center text-ink dark:text-cream">
              <button
                type="button"
                onClick={() => setShowCertModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 grid place-items-center mx-auto mb-4 border border-amber-300">
                <Award className="w-8 h-8" />
              </div>

              <span className="text-xs font-bold uppercase tracking-[0.3em] text-amber-700 dark:text-amber-400 block mb-2">
                ROOTED TOGETHER PHILANTHROPY
              </span>

              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-ink dark:text-cream">
                CHỨNG NHẬN NHÀ HẢO TÂM ĐỒNG HÀNH
              </h2>

              <p className="text-xs text-ink/60 dark:text-cream/60 mt-3 max-w-md mx-auto">
                Bản chứng nhận điện tử xác nhận tư cách Nhà từ thiện tiêu biểu và đóng góp đối soát chính thức vào các dự án cộng đồng.
              </p>

              <div className="my-8 py-6 border-y border-amber-200 dark:border-amber-800/60 space-y-3">
                <p className="text-xs uppercase text-ink/50 dark:text-cream/50 tracking-widest font-bold">Vinh danh</p>
                <p className="font-serif text-3xl font-bold text-forest dark:text-leaf">
                  {impact?.donorName || user?.fullName || 'Quý Nhà Hảo Tâm'}
                </p>
                <p className="text-xs text-ink/70 dark:text-cream/70">
                  Tổng mức tài trợ đối soát: <span className="font-bold text-amber-700 dark:text-amber-400 text-base">${(impact?.totalDonatedAmount ?? 0).toLocaleString()}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-ink/60 dark:text-cream/60 text-left">
                <div>
                  <span className="block text-[10px] uppercase text-ink/40">Mã chứng chỉ:</span>
                  <span className="font-bold text-forest dark:text-leaf">{impact?.certificateCode}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-ink/40">Thời điểm xác thực:</span>
                  <span>{new Date(impact?.verifiedAt || Date.now()).toLocaleDateString('vi-VN')}</span>
                </div>
              </div>

              <div className="mt-8 flex justify-center gap-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-6 py-2.5 rounded-full bg-forest text-white font-bold text-xs uppercase tracking-wider hover:bg-ink transition flex items-center gap-2 cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4" />
                  <span>In / Lưu PDF Chứng Nhận</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Propose Campaign Modal */}
        {showProposeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg bg-white dark:bg-[#1A231E] rounded-3xl p-8 border border-ink/5 dark:border-white/10 shadow-2xl text-ink dark:text-cream">
              <button
                type="button"
                onClick={() => setShowProposeModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 mb-6">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 grid place-items-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold">Đề Xuất Chiến Dịch Thiện Nguyện</h3>
                  <p className="text-xs text-ink/60 dark:text-cream/60">Chiến dịch sẽ ở trạng thái Chờ duyệt cho đến khi Admin phê chuẩn.</p>
                </div>
              </div>

              <form onSubmit={handleProposeCampaign} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    Tên Chiến Dịch / Mục Tiêu <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ví dụ: Nước Sạch Học Đường Tây Nguyên 2026"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    Mô Tả Ý Nghĩa & Đối Tượng Thụ Hưởng <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Nêu rõ hoàn cảnh, địa bàn thực hiện và kế hoạch phân bổ..."
                    value={campaignDesc}
                    onChange={(e) => setCampaignDesc(e.target.value)}
                    className="w-full p-4 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    URL Hình Ảnh Đại Diện (Tùy chọn)
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/cover.jpg"
                    value={campaignImage}
                    onChange={(e) => setCampaignImage(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest"
                  />
                </div>

                <div className="pt-4 border-t border-ink/5 dark:border-white/10 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowProposeModal(false)}
                    className="px-5 py-2.5 text-xs font-semibold text-ink/60 dark:text-cream/60 hover:text-ink"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCampaign}
                    className="px-6 py-2.5 rounded-full bg-forest text-white font-bold text-xs uppercase tracking-wider hover:bg-ink transition shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingCampaign ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>Gửi Đề Xuất Cho Admin</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>
    </div>
  )
}
