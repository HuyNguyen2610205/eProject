import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiClient } from '@/services/apiClient'
import { ROUTES } from '@/routes/route-paths'

interface PhilanthropistRequestItem {
  id: string
  userId: string
  userEmail: string
  userFullName?: string
  organizationName?: string
  taxIdOrIdentityNumber?: string
  bio: string
  websiteOrSocialUrl?: string
  status: 'Pending' | 'Approved' | 'Rejected'
  adminNotes?: string
  reviewedBy?: string
  reviewedAt?: string
  createdAt: string
}

export function AdminPhilanthropistRequestsPage() {
  const [requests, setRequests] = useState<PhilanthropistRequestItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all')
  const [search, setSearch] = useState('')
  const [processingId, setProcessingId] = useState<string | null>(null)

  const fetchRequests = async () => {
    setIsLoading(true)
    try {
      const url = statusFilter === 'all' 
        ? '/users/philanthropist-requests' 
        : `/users/philanthropist-requests?status=${statusFilter}`
      const res = await apiClient.get<{ success: boolean; data: PhilanthropistRequestItem[] }>(url)
      setRequests(res.data.data || [])
    } catch (err: any) {
      console.error('Lỗi tải danh sách hồ sơ Nhà từ thiện:', err)
      toast.error('Không thể tải danh sách hồ sơ Nhà từ thiện.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [statusFilter])

  const handleApprove = async (item: PhilanthropistRequestItem) => {
    if (!window.confirm(`Xác nhận phê duyệt và chính thức cấp quyền "Nhà từ thiện" cho tài khoản ${item.userEmail}?`)) {
      return
    }

    setProcessingId(item.id)
    try {
      await apiClient.put(`/users/philanthropist-requests/${item.id}/approve`, {
        adminNotes: 'Hồ sơ đã được xác minh và phê chuẩn tư cách Nhà từ thiện đồng hành.',
      })
      toast.success(`Đã phê duyệt và cấp quyền Nhà từ thiện cho ${item.userEmail}!`)
      fetchRequests()
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể phê duyệt hồ sơ.'
      toast.error(msg)
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (item: PhilanthropistRequestItem) => {
    const reason = window.prompt(`Nhập lý do từ chối hồ sơ của ${item.userEmail}:`, 'Thông tin chưa đầy đủ hoặc không đạt tiêu chuẩn xét duyệt.')
    if (reason === null) return

    setProcessingId(item.id)
    try {
      await apiClient.put(`/users/philanthropist-requests/${item.id}/reject`, {
        adminNotes: reason.trim(),
      })
      toast.info(`Đã từ chối hồ sơ đăng ký của ${item.userEmail}.`)
      fetchRequests()
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể từ chối hồ sơ.'
      toast.error(msg)
    } finally {
      setProcessingId(null)
    }
  }

  const filteredItems = requests.filter((r) => {
    const q = search.toLowerCase().trim()
    return (
      !q ||
      r.userEmail.toLowerCase().includes(q) ||
      (r.userFullName && r.userFullName.toLowerCase().includes(q)) ||
      (r.organizationName && r.organizationName.toLowerCase().includes(q)) ||
      r.bio.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-8 font-sans pb-16">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ink/5 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-earth mb-1">
            <Link to={ROUTES.ADMIN_USERS} className="hover:underline">Quản lý người dùng</Link>
            <span>/</span>
            <span className="text-forest font-bold">Thẩm định Nhà từ thiện</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-amber-500" />
            <span>Thẩm định & Cấp quyền Nhà từ thiện</span>
          </h1>
          <p className="text-xs text-ink/60 dark:text-cream/60 mt-1">
            Xem xét hồ sơ đề xuất, xác minh tổ chức / cá nhân hảo tâm trước khi cấp quyền đề xuất chiến dịch và chứng nhận vinh danh.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRequests}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/10 dark:border-white/15 bg-white dark:bg-[#1A231E] text-xs font-bold uppercase tracking-wider text-ink dark:text-cream hover:bg-cream transition shadow-xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-forest ${isLoading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[280px] relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40 dark:text-cream/40" />
          <input
            type="text"
            placeholder="Tìm theo email, họ tên, tổ chức, nội dung giới thiệu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-cream/50 dark:bg-black/20 rounded-2xl text-xs outline-none border border-transparent focus:border-forest/40 transition text-ink dark:text-cream"
          />
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-forest text-white shadow-xs'
                  : 'bg-cream/50 dark:bg-white/5 text-ink/60 dark:text-cream/60 hover:text-ink'
              }`}
            >
              {st === 'all'
                ? 'Tất cả'
                : st === 'Pending'
                ? 'Chờ duyệt'
                : st === 'Approved'
                ? 'Đã duyệt'
                : 'Đã từ chối'}
            </button>
          ))}
        </div>
      </div>

      {/* Requests List */}
      {isLoading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
          <p className="text-xs text-ink/60 dark:text-cream/60">Đang tải danh sách hồ sơ thẩm định...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-12 text-center border border-ink/5 dark:border-white/10">
          <Sparkles className="w-10 h-10 mx-auto text-amber-400 mb-3" />
          <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">Không có hồ sơ nào</h3>
          <p className="text-xs text-ink/50 dark:text-cream/50 mt-1">
            Hiện tại không tìm thấy đơn đăng ký Nhà từ thiện nào theo điều kiện lọc.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredItems.map((item) => {
            const isProcessing = processingId === item.id
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 sm:p-8 shadow-sm border border-ink/5 dark:border-white/10 hover:border-amber-400/40 transition-all flex flex-col justify-between gap-6"
              >
                <div>
                  {/* Top status & date header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-ink/5 dark:border-white/10">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                          item.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : item.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {item.status === 'Approved' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đã phê chuẩn</span>
                          </>
                        ) : item.status === 'Rejected' ? (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Đã từ chối</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            <span>Chờ thẩm định</span>
                          </>
                        )}
                      </span>
                      <span className="text-xs text-ink/40 dark:text-cream/40">
                        Nộp ngày: {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    {item.organizationName && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-forest dark:text-leaf bg-forest/10 dark:bg-forest/20 px-3 py-1 rounded-xl">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{item.organizationName}</span>
                      </span>
                    )}
                  </div>

                  {/* Applicant Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-4 text-xs">
                    <div>
                      <span className="text-ink/40 dark:text-cream/40 font-semibold block uppercase tracking-wider text-[10px]">
                        Họ và tên
                      </span>
                      <p className="font-bold text-ink dark:text-cream mt-0.5">
                        {item.userFullName || 'Chưa cập nhật'}
                      </p>
                    </div>

                    <div>
                      <span className="text-ink/40 dark:text-cream/40 font-semibold block uppercase tracking-wider text-[10px]">
                        Email tài khoản
                      </span>
                      <p className="font-bold text-ink dark:text-cream mt-0.5">{item.userEmail}</p>
                    </div>

                    {item.taxIdOrIdentityNumber && (
                      <div>
                        <span className="text-ink/40 dark:text-cream/40 font-semibold block uppercase tracking-wider text-[10px]">
                          Mã số thuế / CCCD
                        </span>
                        <p className="font-mono font-bold text-ink dark:text-cream mt-0.5">
                          {item.taxIdOrIdentityNumber}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Bio Content */}
                  <div className="mt-4 p-4 rounded-2xl bg-cream/40 dark:bg-white/5 border border-ink/5 dark:border-white/10 text-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-earth block mb-1">
                      Giới thiệu quá trình hoạt động thiện nguyện:
                    </span>
                    <p className="text-ink/80 dark:text-cream/80 whitespace-pre-wrap leading-relaxed">
                      {item.bio}
                    </p>
                  </div>

                  {item.websiteOrSocialUrl && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs">
                      <span className="text-ink/40 dark:text-cream/40">Website / Cổng thông tin:</span>
                      <a
                        href={item.websiteOrSocialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-forest hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        <span>{item.websiteOrSocialUrl}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {item.adminNotes && (
                    <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-bold">Ghi chú quản trị:</span> {item.adminNotes}
                    </div>
                  )}
                </div>

                {/* Actions Bar */}
                <div className="pt-4 border-t border-ink/5 dark:border-white/10 flex items-center justify-end gap-3">
                  {item.status === 'Pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReject(item)}
                        disabled={isProcessing}
                        className="px-5 py-2.5 rounded-2xl border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold uppercase tracking-wider transition cursor-pointer"
                      >
                        Từ chối
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(item)}
                        disabled={isProcessing}
                        className="px-6 py-2.5 rounded-2xl bg-forest hover:bg-ink text-white text-xs font-bold uppercase tracking-wider transition shadow-md shadow-forest/20 inline-flex items-center gap-2 cursor-pointer"
                      >
                        {isProcessing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-amber-300" />
                        )}
                        <span>Phê duyệt & Cấp quyền Nhà từ thiện</span>
                      </button>
                    </>
                  ) : item.status === 'Rejected' ? (
                    <button
                      type="button"
                      onClick={() => handleApprove(item)}
                      disabled={isProcessing}
                      className="px-5 py-2 rounded-xl bg-forest text-white text-xs font-bold uppercase tracking-wider hover:bg-ink transition"
                    >
                      Xem xét lại & Phê duyệt
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Đã hoàn tất cấp quyền vào hệ thống</span>
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
