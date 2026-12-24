import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { programmeStatusLabel } from '@/i18n/statusTranslation'
import { isProgrammeRegistrationClosed } from '@/pages/programmes/programmeRegistration'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import { useAuth } from '@/context/useAuth'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useProgrammesQuery, useRegisterProgrammeMutation } from '@/pages/programmes/useProgrammesQuery'
import { Programme } from '@/types/content'
import { ErrorState } from '@/components/common/ErrorState'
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

const EMPTY_PROGRAMMES: Programme[] = []

export function ProgrammesPage() {
  const { t, i18n } = useTranslation('common')
  const isVi = i18n.language?.startsWith('vi')
  const navigate = useNavigate()
  const { user, isAuthenticated, isLoading: checkingSession } = useAuth()

  const { data: programmes = EMPTY_PROGRAMMES, isLoading: isLoadingProgrammes, isError, refetch } = useProgrammesQuery()
  const registerMutation = useRegisterProgrammeMutation()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Modal xem chi tiết chương trình
  const [params, setParams] = useSearchParams()
  const programmeId = params.get('programmeId')
  const viewingProgramme = programmes.find(p => String(p.id) === programmeId)
  const setViewingProgramme = (programme: Programme | null) => {
    const next = new URLSearchParams(params)
    if (programme) next.set('programmeId', String(programme.id))
    else next.delete('programmeId')
    setParams(next, { replace: true })
  }

  // Modal đăng ký tình nguyện viên
  const [requestedProgramme, setRequestedProgramme] = useState<Programme | null>(null)
  const joinId = params.get('join')
  const resumedProgramme = programmes.find(p => String(p.id) === joinId && !isProgrammeRegistrationClosed(p))
  const registeringProgramme = !checkingSession && isAuthenticated && user
    ? requestedProgramme ?? resumedProgramme
    : null
  const [nameInput, setVolunteerName] = useState<string | null>(null)
  const [phoneInput, setVolunteerPhone] = useState<string | null>(null)
  const volunteerName = nameInput ?? user?.fullName ?? ''
  const volunteerEmail = user?.email ?? ''
  const volunteerPhone = phoneInput ?? user?.phoneNumber ?? ''
  const [volunteerMotivation, setVolunteerMotivation] = useState('')

  const isSubmittingVol = registerMutation.isPending
  const closeRegistration = () => {
    setRequestedProgramme(null)
    if (joinId) {
      const next = new URLSearchParams(params)
      next.delete('join')
      setParams(next, { replace: true })
    }
  }

  // ESC để đóng modal + khóa cuộn nền khi modal mở
  useModalDismiss(!!viewingProgramme, () => setViewingProgramme(null))
  useModalDismiss(!!registeringProgramme, closeRegistration)

  const handleOpenRegisterModal = (p: Programme) => {
    if (isProgrammeRegistrationClosed(p)) {
      toast.error(
        isVi
          ? 'Chương trình đã kết thúc hoặc ngừng nhận đăng ký.'
          : 'This programme is closed for registration.'
      )
      return
    }
    setVolunteerName(null)
    setVolunteerPhone(null)
    setVolunteerMotivation('')
    setRequestedProgramme(p)
  }

  // A user can click Join while the existing session is still being restored.
  useEffect(() => {
    if (checkingSession || !requestedProgramme) return
    if (!isAuthenticated || !user) {
      toast.info(
        isVi
          ? 'Vui lòng đăng nhập để đăng ký tham gia chương trình.'
          : 'Please log in to register as a volunteer.'
      )
      navigate(ROUTES.LOGIN, {
        state: { from: { pathname: ROUTES.PROGRAMMES, search: '?join=' + requestedProgramme.id } },
      })
    }
  }, [checkingSession, requestedProgramme, isAuthenticated, user, navigate, isVi])

  const filteredProgrammes = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return programmes.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(keyword) ||
        p.description?.toLowerCase().includes(keyword) ||
        (p.location && p.location.toLowerCase().includes(keyword)) ||
        (p.ngoName && p.ngoName.toLowerCase().includes(keyword))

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
            closeRegistration()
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

            {/* Programme metrics */}
            <div className="grid grid-cols-2 gap-3 sm:gap-6 mt-8 pt-8 border-t border-white/15 max-w-xl">
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-earth-light block">
                  {isLoadingProgrammes || isError ? '—' : programmes.length}
                </span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {isVi ? 'Chương trình thực địa' : 'Field Programmes'}
                </span>
              </div>
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-leaf block">{isLoadingProgrammes || isError ? '—' : programmes.reduce((sum, p) => sum + p.registrationsCount, 0)}</span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {isVi ? 'Lượt đăng ký' : 'Volunteer registrations'}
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
                { id: 'Ongoing', labelVi: 'Đang Triển Khai', labelEn: 'Active Now' },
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
                  aria-label={isVi ? 'Tìm kiếm chương trình' : 'Search programmes'}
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
          ) : isError ? (
            <ErrorState message={isVi ? 'Không thể tải danh sách chương trình.' : 'Unable to load programmes.'} onRetry={() => void refetch()} />
          ) : programmes.length === 0 ? (
            <p className="py-16 text-center">{isVi ? 'Chưa có chương trình' : 'No programmes yet'}</p>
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
                const isClosed = isProgrammeRegistrationClosed(prog)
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
                          {programmeStatusLabel(prog.status, t)}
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
      {programmeId && !isLoadingProgrammes && !isError && !viewingProgramme && (
        <div role="alert" className="mx-auto max-w-3xl p-5 text-center">
          {isVi ? 'Chương trình này không còn trong danh sách.' : 'This programme is no longer listed.'}
          <button type="button" className="ml-3 underline" onClick={() => setViewingProgramme(null)}>
            {isVi ? 'Đóng' : 'Dismiss'}
          </button>
        </div>
      )}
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
                  {programmeStatusLabel(viewingProgramme.status, t)}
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
                {!isProgrammeRegistrationClosed(viewingProgramme) && (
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
              onClick={closeRegistration}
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
                  <label htmlFor="programmes-volunteer-name" className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Họ và Tên *' : 'Full Name *'}
                  </label>
                  <input
                    id="programmes-volunteer-name"
                    type="text"
                    required
                    value={volunteerName}
                    onChange={(e) => setVolunteerName(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream rounded-xl focus:border-forest focus:outline-none transition-colors"
                    placeholder={isVi ? 'Nguyễn Văn A' : 'Jane Doe'}
                  />
                </div>

                <div>
                  <label htmlFor="programmes-volunteer-email" className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Địa Chỉ Email *' : 'Email Address *'}
                  </label>
                  <input
                    id="programmes-volunteer-email"
                    type="email"
                    required
                    readOnly
                    value={volunteerEmail}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-sage/30 dark:bg-white/5 text-ink/75 dark:text-cream/75 rounded-xl cursor-not-allowed focus:outline-none"
                    placeholder="email@example.com"
                  />
                </div>

                <div>
                  <label htmlFor="programmes-volunteer-phone" className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Số Điện Thoại / Zalo *' : 'Phone Number *'}
                  </label>
                  <input
                    id="programmes-volunteer-phone"
                    type="tel"
                    required
                    value={volunteerPhone}
                    onChange={(e) => setVolunteerPhone(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream rounded-xl focus:border-forest focus:outline-none transition-colors"
                    placeholder="0912 345 678"
                  />
                </div>

                <div>
                  <label htmlFor="programmes-volunteer-motivation" className="block text-xs font-semibold uppercase tracking-wider text-ink/70 dark:text-cream/70 mb-1.5">
                    {isVi ? 'Ghi Chú / Nguyện Vọng (Không bắt buộc)' : 'Motivation / Note (Optional)'}
                  </label>
                  <textarea
                    id="programmes-volunteer-motivation"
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
                    onClick={closeRegistration}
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
