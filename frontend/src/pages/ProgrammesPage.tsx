import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import { useAuth } from '@/hooks/useAuth'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useProgrammesQuery, useRegisterProgrammeMutation } from '@/hooks/queries'
import { Programme } from '@/types/content'
import axios from 'axios'
import {
  Calendar,
  MapPin,
  Users,
  Search,
  Building2,
  X,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'

const FALLBACK_PROGRAMMES: Programme[] = [
  {
    id: 1,
    ngoId: 1,
    ngoName: 'UNICEF Vietnam / Clean Water Taskforce',
    title: 'Hành Trình Giếng Nước Sinh Tồn Vùng Khô Hạn',
    description: 'Khoan và lắp đặt 20 giếng ngầm năng lượng mặt trời tại các buôn làng thiếu nước sạch nghiêm trọng trong mùa khô hạn kéo dài.',
    category: 'Clean Water',
    location: 'Ninh Thuận & Bình Thuận',
    startDate: '2026-11-15T00:00:00Z',
    endDate: '2027-02-28T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1541976590-713941681591?auto=format&fit=crop&w=800&q=80',
    status: 'Upcoming',
    isFeatured: true,
    registrationsCount: 42,
  },
  {
    id: 2,
    ngoId: 2,
    ngoName: 'Quỹ Phẫu Thuật Nụ Cười (Operation Smile)',
    title: 'Chiến Dịch Khám & Phẫu Thuật Hở Môi Hàm Ếch 2026',
    description: 'Mang lại nụ cười rạng rỡ và khả năng giao tiếp tự tin cho hơn 150 em nhỏ có hoàn cảnh khó khăn tại khu vực Tây Bắc.',
    category: 'Healthcare',
    location: 'Bệnh viện Đa Khoa Tỉnh Sơn La',
    startDate: '2026-12-01T00:00:00Z',
    endDate: '2026-12-10T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=800&q=80',
    status: 'Active',
    isFeatured: true,
    registrationsCount: 88,
  },
  {
    id: 3,
    ngoId: 3,
    ngoName: 'Dự Án Áo Ấm Vùng Cao & Cơm Có Thịt',
    title: 'Đông Ấm Cho Em — 10.000 Bộ Chăn Áo & Dinh Dưỡng',
    description: 'Cung cấp chăn bông, áo khoác ấm mùa đông và nâng cao khẩu phần ăn học đường cho học sinh mầm non & tiểu học vùng cao biên giới.',
    category: 'Child Nutrition',
    location: 'Hà Giang & Điện Biên',
    startDate: '2026-10-20T00:00:00Z',
    endDate: '2027-01-15T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80',
    status: 'Active',
    isFeatured: true,
    registrationsCount: 135,
  },
  {
    id: 4,
    ngoId: 4,
    ngoName: 'Liên Minh Giáo Dục STEM Vùng Sâu',
    title: 'Thư Viện Số Năng Lượng Mặt Trời Cho Điểm Trường Khó Khăn',
    description: 'Lắp đặt 15 phòng máy tính trang bị Internet vệ tinh và hệ thống năng lượng mặt trời tại các điểm trường bán trú.',
    category: 'Education',
    location: 'Kon Tum & Gia Lai',
    startDate: '2026-11-20T00:00:00Z',
    endDate: '2027-03-30T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=800&q=80',
    status: 'Upcoming',
    isFeatured: true,
    registrationsCount: 29,
  },
  {
    id: 5,
    ngoId: 1,
    ngoName: 'Trung Tâm Khắc Phục Hậu Quả Thiên Tai',
    title: 'Xây Dựng 50 Căn Nhà Phao Chống Lũ Miền Trung',
    description: 'Ứng dụng thiết kế nhà phao an toàn chống lũ tự nâng theo mực nước, bảo vệ tính mạng và tài sản cho bà con vùng rốn lũ.',
    category: 'Emergency Relief',
    location: 'Quảng Bình & Quảng Trị',
    startDate: '2026-08-10T00:00:00Z',
    endDate: '2026-10-30T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?auto=format&fit=crop&w=800&q=80',
    status: 'Completed',
    isFeatured: false,
    registrationsCount: 210,
  },
  {
    id: 6,
    ngoId: 2,
    ngoName: 'Quỹ Mắt Sáng Tương Lai',
    title: 'Mổ Đục Thủy Tinh Thể Miễn Phí Cho Người Cao Tuổi',
    description: 'Khám mắt và phẫu thuật Phaco thay thủy tinh thể nhân tạo miễn phí cho 300 cụ già có hoàn cảnh neo đơn.',
    category: 'Healthcare',
    location: 'Đồng Tháp & An Giang',
    startDate: '2026-11-05T00:00:00Z',
    endDate: '2026-12-20T00:00:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=800&q=80',
    status: 'Active',
    isFeatured: false,
    registrationsCount: 64,
  },
]

export function ProgrammesPage() {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()

  const { data: programmesData, isLoading: isLoadingProgrammes } = useProgrammesQuery()
  const registerMutation = useRegisterProgrammeMutation()

  const programmes = useMemo(() => {
    if (isLoadingProgrammes) return []
    return programmesData && programmesData.length > 0 ? programmesData : FALLBACK_PROGRAMMES
  }, [programmesData, isLoadingProgrammes])

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Modal xem chi tiết chương trình
  const [viewingProgramme, setViewingProgramme] = useState<Programme | null>(null)

  // Modal đăng ký tình nguyện viên
  const [registeringProgramme, setRegisteringProgramme] = useState<Programme | null>(null)
  const [volunteerName, setVolunteerName] = useState('')
  const [volunteerEmail, setVolunteerEmail] = useState('')
  const [volunteerPhone, setVolunteerPhone] = useState('')
  const [volunteerMotivation, setVolunteerMotivation] = useState('')

  const isSubmittingVol = registerMutation.isPending

  // ESC để đóng modal + khóa cuộn nền khi modal mở
  useModalDismiss(!!viewingProgramme, () => setViewingProgramme(null))
  useModalDismiss(!!registeringProgramme, () => setRegisteringProgramme(null))

  const isRegistrationClosed = (p: Programme) => {
    const normalized = p.status.toLowerCase()
    if (normalized === 'completed' || normalized === 'cancelled' || normalized === 'archived') {
      return true
    }
    if (p.endDate) {
      const end = new Date(p.endDate)
      const today = new Date()
      today.setUTCHours(0, 0, 0, 0)
      if (!Number.isNaN(end.getTime()) && end < today) {
        return true
      }
    }
    return false
  }

  const handleOpenRegisterModal = (p: Programme) => {
    if (isRegistrationClosed(p)) {
      toast.error(
        isVi
          ? 'Chương trình đã kết thúc hoặc ngừng nhận đăng ký.'
          : 'This programme is closed for registration.'
      )
      return
    }
    if (!isAuthenticated || !user) {
      toast.info(
        isVi
          ? 'Vui lòng đăng nhập để đăng ký tham gia chương trình.'
          : 'Please log in to register as a volunteer.'
      )
      navigate(ROUTES.LOGIN)
      return
    }
    setRegisteringProgramme(p)
    setVolunteerName(user.fullName || '')
    setVolunteerEmail(user.email || '')
    setVolunteerPhone(user.phoneNumber || '')
    setVolunteerMotivation('')
  }

  const filteredProgrammes = useMemo(() => {
    return programmes.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.location && p.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.ngoName && p.ngoName.toLowerCase().includes(searchTerm.toLowerCase()))

      const matchStatus =
        selectedStatus === 'all' || p.status.toLowerCase() === selectedStatus.toLowerCase()

      return matchSearch && matchStatus
    })
  }, [programmes, searchTerm, selectedStatus])

  const handleVolunteerSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!registeringProgramme) return

    if (!volunteerName.trim() || !volunteerEmail.trim() || !volunteerPhone.trim()) {
      toast.error(isVi ? 'Vui lòng điền đầy đủ thông tin' : 'Please fill all required fields')
      return
    }

    registerMutation.mutate(
      {
        programmeId: registeringProgramme.id,
        data: {
          fullName: volunteerName.trim(),
          email: volunteerEmail.trim(),
          phone: volunteerPhone.trim(),
          motivation:
            volunteerMotivation.trim() ||
            (isVi
              ? 'Tình nguyện viên tham gia chiến dịch thực địa.'
              : 'Field volunteer registration.'),
        },
      },
      {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(
              isVi
                ? `Đăng ký thành công tham gia "${registeringProgramme.title}"! Ban tổ chức sẽ liên hệ qua email ${volunteerEmail}.`
                : `Successfully registered for "${registeringProgramme.title}"! We will contact you at ${volunteerEmail}.`
            )
            setRegisteringProgramme(null)
          } else {
            toast.error(
              response.message || (isVi ? 'Đăng ký không thành công' : 'Registration failed')
            )
          }
        },
        onError: (err: unknown) => {
          if (axios.isAxiosError(err)) {
            const msg = err.response?.data?.message || err.response?.data?.errors?.[0]
            toast.error(msg || (isVi ? 'Lỗi đăng ký chương trình' : 'Failed to register'))
          } else {
            toast.error(isVi ? 'Đã xảy ra lỗi không xác định' : 'Unknown error')
          }
        },
      }
    )
  }

  return (
    <div className="min-h-screen bg-cream dark:bg-[#111612] text-ink dark:text-cream transition-colors duration-500 font-sans pb-20">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* ======================================================== */}
        {/* 1. HERO BANNER: INSPIRING FIELD PROGRAMMES HEADER        */}
        {/* ======================================================== */}
        <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#254A3C] to-forest text-white p-8 sm:p-12 lg:p-16 mb-10 overflow-hidden shadow-warm">
          {/* Ambient Botanical Glows & Radial Dots */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-forest/30 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-earth/25 rounded-full blur-3xl pointer-events-none" />
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(rgba(212, 165, 116, 0.25) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          <div className="relative z-10 max-w-3xl">
            {/* Eyebrow Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-earth-light text-xs font-semibold uppercase tracking-wider mb-5">
              <Sparkles className="w-4 h-4 text-earth" />
              <span>
                {isVi
                  ? 'Hoạt Động Thực Địa & Kết Nối Tình Nguyện'
                  : 'Frontline Expeditions & Volunteer Alliances'}
              </span>
            </div>

            {/* Main Heading in Playfair Display serif */}
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-tight">
              {isVi
                ? 'Những Sứ Mệnh Thay Đổi Cuộc Đời Tại Thực Địa'
                : 'Frontline Expeditions & Active Missions'}
            </h1>

            <p className="mt-5 text-sm sm:text-base lg:text-lg text-[#F0F6F2]/85 font-normal leading-relaxed max-w-2xl">
              {isVi
                ? 'Từ những chuyến xe tiếp tế lương thực khẩn cấp, phẫu thuật y tế đến lớp học vùng cao, hãy cùng Rooted Together trực tiếp lan tỏa giá trị nhân ái và cống hiến sức trẻ vì cộng đồng.'
                : 'Structured field programmes with milestone disbursement, transparent reporting, and direct volunteer engagement.'}
            </p>

            {/* 3 Impact Metric Badges */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 mt-8 pt-8 border-t border-white/15 max-w-xl">
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-earth-light block">
                  {programmes.length > 0 ? `${programmes.length}+` : '12+'}
                </span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {isVi ? 'Chương trình thực địa' : 'Active Programmes'}
                </span>
              </div>
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-leaf block">580+</span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {isVi ? 'Tình nguyện viên đã đến' : 'Field Volunteers'}
                </span>
              </div>
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-white block">100%</span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {isVi ? 'Nghiệm thu công khai' : 'Transparent Audits'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 2. INTERACTIVE TOOLBAR: STATUS TABS, SEARCH & COUNT      */}
        {/* ======================================================== */}
        <section className="mb-10">
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-4 sm:p-6 border border-sage/70 dark:border-white/10 shadow-xs space-y-4">
            {/* Status Tabs Row */}
            <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-none">
              {[
                { id: 'all', labelVi: 'Tất Cả Trạng Thái', labelEn: 'All Statuses' },
                { id: 'Active', labelVi: 'Đang Triển Khai', labelEn: 'Active Now' },
                { id: 'Upcoming', labelVi: 'Sắp Diễn Ra', labelEn: 'Upcoming' },
                { id: 'Completed', labelVi: 'Đã Hoàn Thành', labelEn: 'Completed' },
              ].map((tab) => {
                const isActive = selectedStatus === tab.id
                const count =
                  tab.id === 'all'
                    ? programmes.length
                    : programmes.filter(
                        (p) => p.status.toLowerCase() === tab.id.toLowerCase()
                      ).length

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedStatus(tab.id)}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-forest text-white shadow-sm shadow-forest/25'
                        : 'bg-white dark:bg-white/5 text-ink/75 dark:text-cream/75 border border-sage/80 dark:border-white/10 hover:border-forest/50'
                    }`}
                  >
                    {isVi ? tab.labelVi : tab.labelEn} {count > 0 ? `(${count})` : ''}
                  </button>
                )
              })}
            </div>

            {/* Search & Filter Options Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-sage/60 dark:border-white/10">
              {/* Search Input */}
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink/40 dark:text-cream/40" />
                <input
                  type="text"
                  placeholder={
                    isVi
                      ? 'Tìm kiếm theo tên chương trình, địa bàn hoặc đối tác...'
                      : 'Search programmes, location, partner...'
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest transition-all"
                />
              </div>

              {/* Result Count & Quick Tag */}
              <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                <span className="text-xs font-medium text-ink/60 dark:text-cream/60">
                  {isVi ? (
                    <>
                      Đang hiển thị <b>{filteredProgrammes.length}</b> chương trình thực địa
                    </>
                  ) : (
                    <>
                      Showing <b>{filteredProgrammes.length}</b> field programmes
                    </>
                  )}
                </span>
                <div className="flex items-center gap-1.5 text-xs font-bold text-forest dark:text-leaf bg-sage/50 dark:bg-white/5 px-3 py-1.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>2026</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 3. PROGRAMMES 3-COLUMN CARDS GRID                        */}
        {/* ======================================================== */}
        <section className="mb-16">
          {isLoadingProgrammes ? (
            <div className="py-16 text-center text-sm text-ink/65 dark:text-cream/70">
              {isVi ? 'Đang tải danh sách chương trình...' : 'Loading programmes...'}
            </div>
          ) : filteredProgrammes.length === 0 ? (
            <div className="border border-dashed border-sage dark:border-white/10 bg-white/50 dark:bg-[#1A231E]/50 py-16 px-8 rounded-3xl flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-forest/10 text-forest mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">
                {isVi ? 'Không tìm thấy chương trình phù hợp' : 'No matching programmes'}
              </h3>
              <p className="text-xs text-ink/65 dark:text-cream/70 max-w-sm leading-relaxed mx-auto">
                {isVi
                  ? 'Thử đổi từ khóa tìm kiếm hoặc chọn "Tất Cả Trạng Thái" để xem danh sách đầy đủ.'
                  : 'Try a different keyword or reset status filters to view all active programmes.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('')
                  setSelectedStatus('all')
                }}
                className="mt-2 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-full border border-forest text-forest dark:text-leaf hover:bg-forest hover:text-white transition cursor-pointer"
              >
                {isVi ? 'Xóa Bộ Lọc' : 'Clear Filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredProgrammes.map((prog) => {
                const isUpcoming = prog.status.toLowerCase() === 'upcoming'
                const isClosed = isRegistrationClosed(prog)
                const isCompleted = prog.status.toLowerCase() === 'completed'

                return (
                  <article
                    key={prog.id}
                    className="group rounded-3xl overflow-hidden bg-white dark:bg-[#1A231E] border border-sage/80 dark:border-white/10 hover:shadow-card hover:border-forest/50 transition-all duration-300 flex flex-col h-full font-sans"
                  >
                    {/* Cover Image */}
                    <div className="h-56 overflow-hidden relative">
                      <img
                        src={
                          prog.imageUrl ||
                          'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80'
                        }
                        alt={prog.title}
                        onError={(e) => {
                          const target = e.currentTarget
                          target.onerror = null
                          target.src =
                            'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80'
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />

                      {/* Status Badge */}
                      <div className="absolute top-3.5 left-3.5">
                        <span
                          className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full shadow-md ${
                            isUpcoming
                              ? 'bg-earth text-white'
                              : isCompleted
                              ? 'bg-ink/75 text-white'
                              : 'bg-forest text-white'
                          }`}
                        >
                          {isUpcoming
                            ? isVi
                              ? 'Sắp diễn ra'
                              : 'Upcoming'
                            : isCompleted
                            ? isVi
                              ? 'Đã hoàn thành'
                              : 'Completed'
                            : isVi
                            ? 'Đang triển khai'
                            : 'Active'}
                        </span>
                      </div>

                      {/* Location Badge */}
                      {prog.location && (
                        <div className="absolute bottom-3 right-3 bg-ink/75 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-full flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-earth-light" />
                          <span className="truncate max-w-[180px]">{prog.location}</span>
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-forest dark:text-leaf font-semibold mb-2">
                          <Building2 className="w-3.5 h-3.5" />
                          <span className="truncate">{prog.ngoName}</span>
                        </div>

                        <h3 className="font-serif text-xl font-bold text-ink dark:text-cream leading-snug group-hover:text-forest transition-colors line-clamp-2">
                          <button
                            type="button"
                            onClick={() => setViewingProgramme(prog)}
                            className="text-left cursor-pointer hover:underline focus:outline-none"
                          >
                            {prog.title}
                          </button>
                        </h3>

                        <p className="text-xs sm:text-sm text-ink/65 dark:text-cream/70 mt-2 line-clamp-3 leading-relaxed font-normal">
                          {prog.description}
                        </p>
                      </div>

                      {/* Metadata & Actions */}
                      <div className="mt-6 pt-4 border-t border-sage/60 dark:border-white/10">
                        <div className="flex items-center justify-between text-xs text-ink/65 dark:text-cream/70">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-forest dark:text-leaf" />
                            <span>
                              {new Date(prog.startDate).toLocaleDateString(
                                isVi ? 'vi-VN' : 'en-US'
                              )}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 font-bold text-forest dark:text-leaf">
                            <Users className="w-3.5 h-3.5" />
                            <span>
                              {prog.registrationsCount} {isVi ? 'tình nguyện viên' : 'volunteers'}
                            </span>
                          </div>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setViewingProgramme(prog)}
                            className="py-2.5 px-3 bg-cream dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-ink dark:text-cream border border-sage dark:border-white/10 text-center text-xs font-semibold rounded-full transition cursor-pointer"
                          >
                            {isVi ? 'Chi tiết' : 'Details'}
                          </button>

                          {isClosed ? (
                            <button
                              type="button"
                              disabled
                              className="py-2.5 px-3 bg-sage/60 dark:bg-white/5 text-ink/40 dark:text-cream/40 text-center text-xs font-semibold rounded-full cursor-not-allowed"
                            >
                              {isCompleted
                                ? isVi ? 'Đã khép lại' : 'Completed'
                                : isVi ? 'Ngừng nhận đơn' : 'Closed'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenRegisterModal(prog)}
                              className="py-2.5 px-3 bg-forest hover:bg-ink text-white text-center text-xs font-semibold rounded-full transition shadow-xs cursor-pointer"
                            >
                              {isVi ? 'Tham gia ngay' : 'Join In'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* ======================================================== */}
        {/* 4. BOTTOM VOLUNTEER REGISTRATION BANNER                  */}
        {/* ======================================================== */}
        <section className="max-w-4xl mx-auto text-center">
          <div className="p-8 sm:p-12 lg:p-16 border border-forest/20 dark:border-white/10 bg-gradient-to-br from-[#dfeae1] to-[#e8f1ea] dark:from-[#18281F] dark:to-[#122018] rounded-3xl space-y-5 shadow-warm relative overflow-hidden">
            <div className="w-14 h-14 rounded-full bg-forest text-white flex items-center justify-center mx-auto shadow-md">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold text-ink dark:text-cream">
              {isVi
                ? 'Trở Thành Một Phần Của Đội Ngũ Tiên Phong'
                : 'Become a Part of Our Frontline Pioneer Team'}
            </h2>
            <p className="text-sm sm:text-base text-ink/75 dark:text-cream/75 max-w-xl mx-auto leading-relaxed">
              {isVi
                ? 'Dù bạn là y bác sĩ, kỹ sư công nghệ, nhà giáo hay sinh viên nhiệt huyết, hãy chung tay cùng Rooted Together kiến tạo những điều kỳ diệu cho cộng đồng.'
                : 'Whether you are a medical professional, engineer, educator, or student, step forward with Rooted Together to build enduring hope.'}
            </p>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-4 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 350, behavior: 'smooth' })
                }}
                className="px-8 py-4 bg-forest hover:bg-ink text-white rounded-full shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4 text-white" />
                <span>{isVi ? 'Đăng ký tham gia chiến dịch' : 'Enlist for a Programme'}</span>
              </button>
              <Link
                to={ROUTES.DONATE}
                className="px-8 py-4 bg-white dark:bg-white/10 hover:bg-cream dark:hover:bg-white/20 text-ink dark:text-cream border border-sage dark:border-white/10 rounded-full transition-all flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <span>{isVi ? 'Đóng góp kinh phí dự án' : 'Support With Donation'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ======================================================== */}
      {/* 5. MODAL: PROGRAMME DETAILS VIEW                         */}
      {/* ======================================================== */}
      {viewingProgramme && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setViewingProgramme(null)}
        >
          <div
            className="bg-white dark:bg-[#171D18] border border-sage dark:border-white/10 max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl relative animate-in zoom-in-95 duration-200 text-ink dark:text-cream font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewingProgramme(null)}
              className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center bg-white/90 dark:bg-[#1A221C]/90 text-ink/70 hover:text-ink dark:text-cream/70 dark:hover:text-cream border border-sage/80 dark:border-white/10 rounded-full transition-colors cursor-pointer shadow-xs"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Cover Image */}
            <div className="relative aspect-[16/9] bg-slate-200 overflow-hidden">
              <img
                src={
                  viewingProgramme.imageUrl ||
                  'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80'
                }
                alt={viewingProgramme.title}
                onError={(e) => {
                  const target = e.currentTarget
                  target.onerror = null
                  target.src =
                    'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80'
                }}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3.5 left-3.5">
                <span
                  className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full shadow-md ${
                    viewingProgramme.status.toLowerCase() === 'upcoming'
                      ? 'bg-earth text-white'
                      : viewingProgramme.status.toLowerCase() === 'completed'
                      ? 'bg-ink/75 text-white'
                      : 'bg-forest text-white'
                  }`}
                >
                  {viewingProgramme.status}
                </span>
              </div>
            </div>

            {/* Details Content */}
            <div className="p-6 sm:p-8 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs text-forest dark:text-leaf font-semibold">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{viewingProgramme.ngoName}</span>
                </div>

                <h3 className="font-serif text-2xl font-bold text-ink dark:text-cream leading-snug">
                  {viewingProgramme.title}
                </h3>

                {viewingProgramme.category && (
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-sage dark:bg-white/10 text-forest dark:text-leaf text-xs font-bold uppercase tracking-wider">
                    {viewingProgramme.category}
                  </div>
                )}
              </div>

              <p className="text-sm text-ink/75 dark:text-cream/75 leading-relaxed whitespace-pre-line font-normal">
                {viewingProgramme.description}
              </p>

              {/* Organization & Logistics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-sage/60 dark:border-white/10 text-xs text-ink/70 dark:text-cream/70">
                {viewingProgramme.location && (
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-forest dark:text-leaf shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-[10px] text-forest dark:text-leaf mb-0.5">
                        {isVi ? 'Địa Điểm' : 'Location'}
                      </div>
                      <span>{viewingProgramme.location}</span>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <Calendar className="w-4 h-4 text-forest dark:text-leaf shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[10px] text-forest dark:text-leaf mb-0.5">
                      {isVi ? 'Thời Gian' : 'Timeline'}
                    </div>
                    <span>
                      {new Date(viewingProgramme.startDate).toLocaleDateString(
                        isVi ? 'vi-VN' : 'en-US'
                      )}
                      {viewingProgramme.endDate &&
                        ` — ${new Date(viewingProgramme.endDate).toLocaleDateString(
                          isVi ? 'vi-VN' : 'en-US'
                        )}`}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Users className="w-4 h-4 text-forest dark:text-leaf shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[10px] text-forest dark:text-leaf mb-0.5">
                      {isVi ? 'Tình Nguyện Viên' : 'Volunteers'}
                    </div>
                    <span>
                      {viewingProgramme.registrationsCount}{' '}
                      {isVi ? 'người đã đăng ký' : 'registered'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-3 text-xs font-bold uppercase tracking-wider">
                {!isRegistrationClosed(viewingProgramme) && (
                  <button
                    type="button"
                    onClick={() => {
                      setViewingProgramme(null)
                      handleOpenRegisterModal(viewingProgramme)
                    }}
                    className="flex-1 py-3.5 bg-forest hover:bg-ink text-white rounded-full shadow-md transition-colors cursor-pointer"
                  >
                    {isVi ? 'Tham Gia Ngay' : 'Join Now'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingProgramme(null)}
                  className="flex-1 py-3.5 border border-sage dark:border-white/10 hover:bg-cream dark:hover:bg-white/5 text-ink dark:text-cream rounded-full transition-colors cursor-pointer"
                >
                  {isVi ? 'Đóng' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. MODAL: VOLUNTEER REGISTRATION FORM                    */}
      {/* ======================================================== */}
      {registeringProgramme && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#171D18] border border-sage dark:border-white/10 max-w-lg w-full p-6 sm:p-8 rounded-3xl shadow-2xl relative animate-in zoom-in-95 duration-200 text-ink dark:text-cream font-sans">
            <button
              type="button"
              onClick={() => setRegisteringProgramme(null)}
              className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center bg-cream-soft dark:bg-white/5 text-ink/70 hover:text-ink dark:text-cream/70 dark:hover:text-cream border border-sage/80 dark:border-white/10 rounded-full transition-colors cursor-pointer shadow-xs"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage dark:bg-white/10 text-forest dark:text-leaf text-xs font-bold uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isVi ? 'Đăng Ký Tình Nguyện Viên Thực Địa' : 'Volunteer Registration'}
                </span>
              </div>

              <h3 className="font-serif text-xl font-bold text-ink dark:text-cream leading-snug">
                {registeringProgramme.title}
              </h3>

              <p className="text-xs text-ink/65 dark:text-cream/70 leading-relaxed font-normal">
                {isVi
                  ? 'Vui lòng để lại thông tin để Ban Điều Phối liên hệ xếp lịch và chuẩn bị hậu cần thực địa cho bạn.'
                  : 'Please provide your details so our Field Coordination Committee can arrange logistics.'}
              </p>

              <form onSubmit={handleVolunteerSubmit} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Họ và Tên *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={volunteerName}
                    onChange={(e) => setVolunteerName(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream rounded-xl focus:border-forest focus:outline-none transition-colors"
                    placeholder={isVi ? 'Nguyễn Văn A' : 'Jane Doe'}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Địa Chỉ Email *' : 'Email Address *'}
                  </label>
                  <input
                    type="email"
                    required
                    readOnly
                    value={volunteerEmail}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-sage/30 dark:bg-white/5 text-ink/75 dark:text-cream/75 rounded-xl cursor-not-allowed focus:outline-none"
                    placeholder="email@example.com"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Số Điện Thoại / Zalo *' : 'Phone Number *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={volunteerPhone}
                    onChange={(e) => setVolunteerPhone(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream rounded-xl focus:border-forest focus:outline-none transition-colors"
                    placeholder="0912 345 678"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Ghi Chú / Nguyện Vọng (Không bắt buộc)' : 'Motivation / Note (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={volunteerMotivation}
                    onChange={(e) => setVolunteerMotivation(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream rounded-xl focus:border-forest focus:outline-none transition-colors resize-none"
                    placeholder={
                      isVi
                        ? 'Chia sẻ kỹ năng hoặc lý do bạn muốn tham gia chiến dịch này...'
                        : 'Share your skills or reason for joining this expedition...'
                    }
                  />
                </div>

                <div className="pt-2 flex gap-3 text-xs font-bold uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => setRegisteringProgramme(null)}
                    className="w-1/2 py-3 border border-sage dark:border-white/10 hover:bg-cream dark:hover:bg-white/5 text-ink dark:text-cream rounded-full transition-colors cursor-pointer"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingVol}
                    className="w-1/2 py-3 bg-forest hover:bg-ink text-white rounded-full shadow-md transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingVol
                      ? isVi
                        ? 'Đang gửi...'
                        : 'Submitting...'
                      : isVi
                      ? 'Xác Nhận'
                      : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProgrammesPage
