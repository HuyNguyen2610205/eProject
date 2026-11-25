import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Sparkles,
  ShieldCheck,
  Award,
  Clock,
  ArrowRight,
  Building2,
  Loader2,
  FileCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { apiClient } from '@/services/apiClient'
import { ROUTES } from '@/routes/route-paths'

export function PhilanthropistRegisterPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [organizationName, setOrganizationName] = useState('')
  const [taxIdOrIdentityNumber, setTaxIdOrIdentityNumber] = useState('')
  const [bio, setBio] = useState('')
  const [websiteOrSocialUrl, setWebsiteOrSocialUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [existingRequest, setExistingRequest] = useState<any>(null)
  const [isLoadingStatus, setIsLoadingStatus] = useState(true)

  const isAlreadyPhilanthropist = (user?.roles ?? []).some(
    (r) => r.toLowerCase() === 'philanthropist'
  )

  useEffect(() => {
    async function loadStatus() {
      setIsLoadingStatus(true)
      try {
        const res = await apiClient.get('/users/philanthropist-request/my-status')
        if (res.data?.success && res.data.data) {
          setExistingRequest(res.data.data)
        }
      } catch (err) {
        console.error('Không thể kiểm tra trạng thái đơn đăng ký:', err)
      } finally {
        setIsLoadingStatus(false)
      }
    }
    loadStatus()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bio.trim()) {
      toast.error('Vui lòng giới thiệu quá trình hoạt động thiện nguyện của bạn.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await apiClient.post('/users/philanthropist-request', {
        organizationName: organizationName.trim() || undefined,
        taxIdOrIdentityNumber: taxIdOrIdentityNumber.trim() || undefined,
        bio: bio.trim(),
        websiteOrSocialUrl: websiteOrSocialUrl.trim() || undefined,
      })

      if (res.data?.success) {
        toast.success(res.data.message || 'Gửi hồ sơ đăng ký thành công!')
        setExistingRequest(res.data.data)
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể gửi hồ sơ đăng ký.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans pb-24 dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors">
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-10">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-semibold text-earth mb-4">
          <Link to={ROUTES.HOME} className="hover:underline">Trang chủ</Link>
          <span>/</span>
          <Link to={ROUTES.PROFILE} className="hover:underline">Hồ sơ cá nhân</Link>
          <span>/</span>
          <span className="text-forest font-bold">Đăng ký Nhà từ thiện</span>
        </div>

        {/* Hero Banner */}
        <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#1E3E30] to-forest text-white p-8 sm:p-12 mb-10 overflow-hidden shadow-xl">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider mb-4 border border-amber-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Chương trình Đồng hành Thiện nguyện</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Gia Nhập Mạng Lưới Nhà Từ Thiện
            </h1>
            <p className="text-sm text-white/80 mt-3 font-normal leading-relaxed">
              Trở thành Nhà từ thiện chính thức (Verified Philanthropist) được bảo chứng bởi Rooted Together. Đề xuất chiến dịch, theo dõi phân bổ nguồn vốn và nhận chứng nhận kiểm toán minh bạch 100%.
            </p>
          </div>
        </section>

        {/* If loading status */}
        {isLoadingStatus ? (
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-12 text-center border border-ink/5 dark:border-white/10">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
            <p className="text-xs text-ink/60 dark:text-cream/60">Đang kiểm tra hồ sơ đăng ký của bạn...</p>
          </div>
        ) : isAlreadyPhilanthropist ? (
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 sm:p-12 text-center border border-amber-300 dark:border-amber-700 shadow-sm">
            <div className="w-16 h-16 rounded-3xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 grid place-items-center mx-auto mb-4">
              <Sparkles className="w-8 h-8" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
              Bạn Đã Là Nhà Từ Thiện Chính Thức!
            </h2>
            <p className="text-xs text-ink/70 dark:text-cream/70 max-w-md mx-auto mt-2 leading-relaxed">
              Tài khoản của bạn đã được Admin thẩm định và kích hoạt đầy đủ đặc quyền Nhà từ thiện đồng hành.
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => navigate(ROUTES.PHILANTHROPIST_HUB)}
                className="px-8 py-3.5 bg-forest hover:bg-ink text-white font-bold text-xs uppercase tracking-wider rounded-full shadow-md flex items-center gap-2 cursor-pointer transition-all"
              >
                <span>Mở Không Gian Nhà Từ Thiện</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : existingRequest?.status === 'Pending' ? (
          /* If Request is Pending */
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 sm:p-12 border border-amber-200 dark:border-amber-800 shadow-sm text-center">
            <div className="w-16 h-16 rounded-3xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 grid place-items-center mx-auto mb-4">
              <Clock className="w-8 h-8 animate-pulse" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
              Hồ Sơ Của Bạn Đang Được Thẩm Định
            </h2>
            <p className="text-xs text-ink/70 dark:text-cream/70 max-w-md mx-auto mt-2 leading-relaxed">
              Bạn đã nộp hồ sơ vào lúc <span className="font-bold">{new Date(existingRequest.createdAt).toLocaleString('vi-VN')}</span>. Ban quản trị đang tiến hành xác minh và sẽ phản hồi sớm nhất qua email của bạn.
            </p>
            <div className="mt-6 p-4 max-w-lg mx-auto rounded-2xl bg-cream/40 dark:bg-white/5 border border-ink/5 dark:border-white/10 text-left text-xs space-y-2">
              <p><span className="font-bold text-ink/60 dark:text-cream/60">Tổ chức:</span> {existingRequest.organizationName || 'Cá nhân hảo tâm'}</p>
              <p><span className="font-bold text-ink/60 dark:text-cream/60">Nội dung giới thiệu:</span> {existingRequest.bio}</p>
            </div>
          </div>
        ) : (
          /* Application Form */
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 sm:p-12 border border-ink/5 dark:border-white/10 shadow-sm">
            {/* 3 Value Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10 pb-8 border-b border-ink/5 dark:border-white/10">
              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-cream/30 dark:bg-white/5">
                <FileCheck className="w-6 h-6 text-forest mb-2" />
                <h4 className="font-bold text-xs text-ink dark:text-cream">Đề Xuất Chiến Dịch</h4>
                <p className="text-[11px] text-ink/60 dark:text-cream/60 mt-1">Khởi tạo các mục tiêu thiện nguyện mới để cộng đồng cùng chung tay.</p>
              </div>

              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-cream/30 dark:bg-white/5">
                <Award className="w-6 h-6 text-amber-500 mb-2" />
                <h4 className="font-bold text-xs text-ink dark:text-cream">Chứng Nhận Vinh Danh</h4>
                <p className="text-[11px] text-ink/60 dark:text-cream/60 mt-1">Cấp Chứng nhận Nhà hảo tâm chính thức với mã đối soát minh bạch.</p>
              </div>

              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-cream/30 dark:bg-white/5">
                <ShieldCheck className="w-6 h-6 text-forest mb-2" />
                <h4 className="font-bold text-xs text-ink dark:text-cream">Thẩm Định Nghiêm Ngặt</h4>
                <p className="text-[11px] text-ink/60 dark:text-cream/60 mt-1">Admin kiểm toán đối soát, bảo vệ tối đa tính trung thực của nền tảng.</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink dark:text-cream mb-2">
                  Tên Quỹ / Tổ Chức Thiện Nguyện (Tùy chọn nếu là tổ chức)
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 dark:text-cream/40" />
                  <input
                    type="text"
                    placeholder="Ví dụ: Quỹ Khát Vọng Xanh, Công ty TNHH ABC..."
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-cream/40 dark:bg-black/20 rounded-2xl text-xs outline-none border border-ink/10 dark:border-white/10 focus:border-forest transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink dark:text-cream mb-2">
                  Mã Số Thuế / CCCD Định Danh Xác Minh (Tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="Nhập mã định danh để hồ sơ được duyệt nhanh hơn"
                  value={taxIdOrIdentityNumber}
                  onChange={(e) => setTaxIdOrIdentityNumber(e.target.value)}
                  className="w-full px-4 py-3 bg-cream/40 dark:bg-black/20 rounded-2xl text-xs outline-none border border-ink/10 dark:border-white/10 focus:border-forest transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink dark:text-cream mb-2">
                  Quá Trình Hoạt Động & Tâm Huyết Thiện Nguyện <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Chia sẻ lý do bạn mong muốn trở thành Nhà từ thiện đồng hành, các hoạt động xã hội bạn đã từng tham gia hoặc đóng góp..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-4 bg-cream/40 dark:bg-black/20 rounded-2xl text-xs outline-none border border-ink/10 dark:border-white/10 focus:border-forest transition leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink dark:text-cream mb-2">
                  Website / Liên Kết Truyền Thông (Tùy chọn)
                </label>
                <input
                  type="url"
                  placeholder="https://your-organization.org hoặc trang cá nhân"
                  value={websiteOrSocialUrl}
                  onChange={(e) => setWebsiteOrSocialUrl(e.target.value)}
                  className="w-full px-4 py-3 bg-cream/40 dark:bg-black/20 rounded-2xl text-xs outline-none border border-ink/10 dark:border-white/10 focus:border-forest transition"
                />
              </div>

              <div className="pt-4 border-t border-ink/5 dark:border-white/10 flex items-center justify-between">
                <p className="text-[11px] text-ink/50 dark:text-cream/50 max-w-sm">
                  Thông tin của bạn được bảo mật tuyệt đối và chỉ dùng cho mục đích xác thực tư cách đối tác.
                </p>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-8 py-3.5 bg-forest hover:bg-ink text-white font-bold text-xs uppercase tracking-wider rounded-full shadow-lg shadow-forest/20 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang gửi hồ sơ...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Gửi Hồ Sơ Thẩm Định</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}
