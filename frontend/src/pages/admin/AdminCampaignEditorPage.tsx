import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Info,
  Calendar,
  Image as ImageIcon,
  FileText,
  Trash2,
  Bold,
  Italic,
  Underline,
  List,
  Link as LinkIcon,
  CheckCircle2,
  Check,
  Eye,
  Edit2,
  Lock,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import { ROUTES } from '@/routes/route-paths'
import {
  useAdminCauseDetailQuery,
  useArchiveCampaignMutation,
  useCreateCauseMutation,
  useUpdateCauseMutation,
} from '@/hooks/queries'
import { formatCurrency } from '@/utils/format'

interface CampaignFormState {
  title: string
  slug: string
  isSlugLocked: boolean
  category: string
  status: 'Active' | 'Draft' | 'Paused'
  fundingGoal: number
  raisedAmount: number
  startDate: string
  endDate: string
  coverImage: string
  imageFileName: string
  imageFileSize: string
  shortDescription: string
  longDescription: string
  publishImmediately: boolean
  notifyEmail: boolean
  notifyFacebook: boolean
  metaTitle: string
}

const DEFAULT_FORM: CampaignFormState = {
  title: 'A Classroom for Every Child',
  slug: 'a-classroom-for-every-child',
  isSlugLocked: true,
  category: 'Education',
  status: 'Active',
  fundingGoal: 50000,
  raisedAmount: 0,
  startDate: '2024-10-01',
  endDate: '2024-12-31',
  coverImage: 'https://images.unsplash.com/photo-1509099836639-18ba02c6f6a3?auto=format&fit=crop&w=800&q=80',
  imageFileName: 'classroom-impact.jpg',
  imageFileSize: '1.2 MB • 2400 x 1600 px',
  shortDescription: 'Help us build safe, joyful spaces to learn for 500+ children in rural communities through eco-friendly classrooms.',
  longDescription: `In rural Kenya, many children are forced to study under the shade of trees or in dilapidated structures that offer little protection from the elements. This lack of proper infrastructure isn't just a comfort issue—it's a significant barrier to consistent learning. 

Rooted Together is partnering with local village elders and construction teams to build three new, sustainable classrooms for the Sunshine Primary School. These aren't just walls and a roof; they are safe havens equipped with desks, lighting, and ventilation that create an environment where dreams can finally take root.`,
  publishImmediately: true,
  notifyEmail: true,
  notifyFacebook: false,
  metaTitle: 'Sunshine School Classrooms — Rooted Together',
}

const CATEGORIES = [
  'Education',
  'Nourishment',
  'Opportunity',
  'Healthcare',
  'Environment',
  'Clean Water',
]

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function AdminCampaignEditorPage() {
  const { t } = useTranslation('admin')
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isNew = !id || id === 'new'

  const [form, setForm] = useState<CampaignFormState>(() => ({
    ...DEFAULT_FORM,
    title: '',
    slug: '',
    isSlugLocked: false,
    fundingGoal: 10000,
    raisedAmount: 0,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    coverImage: '',
    imageFileName: 'classroom-library.jpg',
    imageFileSize: '850 KB • 1920 x 1080 px',
    shortDescription: '',
    longDescription: '',
    metaTitle: '',
  }))

  // BIZ-F04: Tải chi tiết chiến dịch từ Admin Detail API (/api/donations/campaigns/admin/{idOrSlug})
  const {
    data: adminCause,
    isLoading: isLoadingCause,
    isError: isCauseError,
  } = useAdminCauseDetailQuery(!isNew ? id : undefined)
  const createMutation = useCreateCauseMutation()
  const updateMutation = useUpdateCauseMutation()
  const archiveMutation = useArchiveCampaignMutation()
  const hydratedIdRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isNew && adminCause && hydratedIdRef.current !== adminCause.id) {
      hydratedIdRef.current = adminCause.id
      const isDraft = adminCause.approvalStatus?.toLowerCase() === 'draft'
      setForm((prev) => ({
        ...prev,
        title: adminCause.name,
        slug: adminCause.slug,
        isSlugLocked: true,
        fundingGoal: Number(adminCause.fundingGoal) > 0 ? Number(adminCause.fundingGoal) : 50000,
        raisedAmount: Number(adminCause.totalRaised) || 0,
        startDate: adminCause.startDate
          ? adminCause.startDate.slice(0, 10)
          : prev.startDate,
        endDate: adminCause.endDate
          ? adminCause.endDate.slice(0, 10)
          : prev.endDate,
        shortDescription: adminCause.description ?? '',
        longDescription: adminCause.description ?? '',
        coverImage: adminCause.imageUrl ?? '',
        status: isDraft ? 'Draft' : adminCause.isActive ? 'Active' : 'Paused',
        metaTitle: `${adminCause.name} — Rooted Together`,
      }))
    }
  }, [isNew, adminCause])

  const [autoSaveTime, setAutoSaveTime] = useState<string | null>(null)
  const [showPreviewModal, setShowPreviewModal] = useState(false)

  // Auto-calculate progress
  const progressPercent = useMemo(() => {
    if (!form.fundingGoal || form.fundingGoal <= 0) return 0
    return Math.min(Math.round((form.raisedAmount / form.fundingGoal) * 100), 100)
  }, [form.raisedAmount, form.fundingGoal])

  // Calculate days left
  const daysLeft = useMemo(() => {
    if (!form.endDate) return 0
    const diff = new Date(form.endDate).getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  }, [form.endDate])

  // Auto-calculate completion checklist & strength
  const checklist = useMemo(() => {
    const hasTitleAndDesc = form.title.trim().length > 3 && form.shortDescription.trim().length > 10
    const hasImage = Boolean(form.coverImage)
    const hasGoal = form.fundingGoal > 0
    const hasDates = Boolean(form.startDate && form.endDate)
    const completedCount = [hasTitleAndDesc, hasImage, hasGoal, hasDates].filter(Boolean).length
    const strength = Math.round((completedCount / 4) * 100)

    return {
      hasTitleAndDesc,
      hasImage,
      hasGoal,
      hasDates,
      strength,
    }
  }, [form])

  // SEO Score
  const seoScore = useMemo(() => {
    const metaLen = (form.metaTitle || form.title).length
    const descLen = form.shortDescription.length
    if (metaLen > 25 && descLen > 50 && descLen <= 160) return { label: 'Good', color: 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300' }
    if (metaLen > 10 && descLen > 20) return { label: 'Fair', color: 'bg-yellow-100 dark:bg-yellow-950/40 text-yellow-800 dark:text-yellow-300' }
    return { label: 'Needs Improvement', color: 'bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300' }
  }, [form.metaTitle, form.title, form.shortDescription])

  // Handlers
  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: prev.isSlugLocked ? prev.slug : slugify(val),
      metaTitle: prev.metaTitle ? prev.metaTitle : `${val} — Rooted Together`,
    }))
  }

  const handleInsertMarkdown = (prefix: string, suffix: string = '') => {
    setForm((prev) => ({
      ...prev,
      longDescription: `${prev.longDescription}\n${prefix}Content${suffix}\n`,
    }))
  }

  const buildPayload = (saveAsDraft: boolean) => {
    const cleanImage = form.coverImage.trim()
    if (cleanImage) {
      if (cleanImage.length > 500) {
        throw new Error('URL ảnh bìa không được vượt quá 500 ký tự.')
      }
      try {
        const parsedUrl = new URL(cleanImage)
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          throw new Error('invalid-protocol')
        }
      } catch {
        throw new Error('URL ảnh bìa phải là đường dẫn tuyệt đối hợp lệ bắt đầu bằng http:// hoặc https://.')
      }
    }
    if (form.fundingGoal <= 0) {
      throw new Error('Mục tiêu gây quỹ phải lớn hơn 0.')
    }
    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      throw new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.')
    }

    return {
      name: form.title.trim(),
      slug: form.slug.trim() || slugify(form.title),
      description: form.longDescription.trim() || form.shortDescription.trim(),
      imageUrl: cleanImage || undefined,
      isActive: saveAsDraft ? false : form.status !== 'Paused',
      saveAsDraft,
      displayOrder: 1,
      fundingGoal: form.fundingGoal,
      startDate: form.startDate ? `${form.startDate}T00:00:00Z` : null,
      endDate: form.endDate ? `${form.endDate}T00:00:00Z` : null,
    }
  }

  const handleSaveDraft = async () => {
    if (!form.title.trim()) {
      toast.error(t('editor.messages.titleRequired'))
      return
    }
    try {
      const payload = buildPayload(true)
      const targetId = adminCause?.id ?? (!isNew && id && !isNaN(Number(id)) ? Number(id) : null)
      if (targetId) {
        await updateMutation.mutateAsync({ id: targetId, data: payload })
      } else {
        await createMutation.mutateAsync(payload)
      }
      const now = new Date()
      setAutoSaveTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
      setForm((prev) => ({ ...prev, status: 'Draft' }))
      toast.success(t('editor.messages.draftSaved'))
      navigate(ROUTES.ADMIN_CAMPAIGNS)
    } catch (err) {
      let msg = t('editor.messages.saveError', { defaultValue: 'Không thể lưu bản nháp.' })
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string } | undefined
        msg = data?.message || err.message || msg
      } else if (err instanceof Error) {
        msg = err.message
      }
      toast.error(msg)
    }
  }

  const handlePublish = async () => {
    if (!form.title.trim()) {
      toast.error(t('editor.messages.titleRequired'))
      return
    }

    try {
      const payload = buildPayload(false)
      const targetId = adminCause?.id ?? (!isNew && id && !isNaN(Number(id)) ? Number(id) : null)
      if (targetId) {
        await updateMutation.mutateAsync({ id: targetId, data: payload })
        toast.success(t('editor.messages.updateSuccess'))
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(t('editor.messages.createSuccess'))
      }
      navigate(ROUTES.ADMIN_CAMPAIGNS)
    } catch (err) {
      let msg = t('editor.messages.saveSuccess')
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string } | undefined
        msg = data?.message || err.message || msg
      } else if (err instanceof Error) {
        msg = err.message
      }
      toast.error(msg)
    }
  }

  const handleDelete = async () => {
    const targetId = adminCause?.id ?? (!isNew && id && !isNaN(Number(id)) ? Number(id) : null)
    if (!targetId) {
      navigate(ROUTES.ADMIN_CAMPAIGNS)
      return
    }
    if (!window.confirm(t('editor.messages.confirmDelete'))) {
      return
    }
    try {
      await archiveMutation.mutateAsync(targetId)
      toast.success(t('editor.messages.deleteSuccess'))
      navigate(ROUTES.ADMIN_CAMPAIGNS)
    } catch (err) {
      let msg = 'Không thể lưu trữ chiến dịch.'
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string } | undefined
        msg = data?.message || err.message || msg
      }
      toast.error(msg)
    }
  }

  if (!isNew && isLoadingCause) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-ink/60 dark:text-cream/60">
        <Loader2 className="w-8 h-8 animate-spin text-forest mb-3" />
        <p className="text-sm">Đang tải thông tin chiến dịch từ máy chủ...</p>
      </div>
    )
  }

  if (!isNew && (isCauseError || !adminCause)) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-4">
        <h2 className="serif text-2xl font-bold text-ink dark:text-cream">Không tìm thấy chiến dịch</h2>
        <p className="text-sm text-ink/60 dark:text-cream/60">
          Chiến dịch không tồn tại hoặc không thể tải từ Backend API.
        </p>
        <Link
          to={ROUTES.ADMIN_CAMPAIGNS}
          className="inline-block rounded-full bg-forest px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-ink transition"
        >
          Quay lại danh sách
        </Link>
      </div>
    )
  }

  return (
    <div className="font-sans space-y-8 p-2 sm:p-4 lg:p-6 text-ink dark:text-cream">
      {/* 1. Top Header Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ink/5 dark:border-white/10 pb-6">
        <div>
          <h1 className="serif text-3xl font-bold text-ink dark:text-cream leading-tight">
            {t('editor.headerTitle')}
          </h1>
          <nav className="flex items-center gap-2 text-xs text-ink/40 dark:text-cream/40 mt-1">
            <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-forest transition">
              {t('sidebar.dashboard')}
            </Link>
            <span>/</span>
            <Link to={ROUTES.ADMIN_CAMPAIGNS} className="hover:text-forest transition">
              {t('sidebar.campaigns')}
            </Link>
            <span>/</span>
            <span className="text-ink/70 dark:text-cream/70 font-medium">
              {isNew ? t('editor.newTitle') : form.title || t('editor.editTitle')}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="flex items-center gap-2 rounded-full border border-ink/10 dark:border-white/15 bg-white dark:bg-[#1A231E] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-ink dark:text-cream hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer shadow-xs"
          >
            {t('editor.saveDraft')}
          </button>

          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="flex items-center gap-2 rounded-full border border-ink/10 dark:border-white/15 bg-white dark:bg-[#1A231E] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-ink dark:text-cream hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t('editor.preview')}</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            className="flex items-center gap-2 rounded-full bg-forest px-6 py-2.5 text-white text-xs font-bold uppercase tracking-widest hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer"
          >
            {isNew ? t('editor.publish') : t('editor.update')}
          </button>
        </div>
      </div>

      {/* 2. Editor Main Content: Left Form + Right Sidebar */}
      <div className="max-w-[1200px] mx-auto grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        
        {/* Left Column: Editor Form */}
        <div className="space-y-6">
          
          {/* Section 1: Basic Information */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-8 shadow-sm border border-ink/5 dark:border-white/10 space-y-6">
            <h2 className="serif text-xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
              <Info className="w-5 h-5 text-forest dark:text-leaf" />
              <span>{t('editor.tabs.basic')}</span>
            </h2>

            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                  {t('editor.fields.title')}
                </label>
                <input
                  type="text"
                  placeholder={t('editor.fields.titlePlaceholder')}
                  value={form.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="form-input text-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50">
                      {t('editor.fields.slug')}
                    </label>
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, isSlugLocked: !p.isSlugLocked }))}
                      className="text-[10px] text-forest dark:text-leaf font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {form.isSlugLocked ? <Lock className="w-3 h-3" /> : <Edit2 className="w-3 h-3" />}
                      <span>{form.isSlugLocked ? t('editor.slugLocked') : t('editor.slugEditable')}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={form.slug}
                      readOnly={form.isSlugLocked}
                      onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                      className={`form-input font-mono text-xs ${
                        form.isSlugLocked ? 'bg-cream/30 dark:bg-white/5 text-ink/40 dark:text-cream/40 cursor-not-allowed' : ''
                      }`}
                    />
                    <Edit2 className="w-3.5 h-3.5 absolute right-3.5 top-1/2 -translate-y-1/2 text-ink/20 dark:text-cream/20 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                    {t('editor.fields.category')}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="form-input text-xs font-medium cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                  {t('editor.fields.status')}
                </label>
                <div className="flex flex-wrap gap-3">
                  {(['Active', 'Draft', 'Paused'] as const).map((st) => {
                    const isSelected = form.status === st
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, status: st }))}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                          isSelected
                            ? 'bg-forest text-white shadow-xs'
                            : 'border border-ink/10 dark:border-white/10 text-ink/40 dark:text-cream/40 hover:bg-cream dark:hover:bg-white/5'
                        }`}
                      >
                        {t(`status.${st.toLowerCase()}`, { defaultValue: st })}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Funding & Timeline */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-8 shadow-sm border border-ink/5 dark:border-white/10 space-y-6">
            <h2 className="serif text-xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-forest dark:text-leaf" />
              <span>{t('editor.tabs.goals')}</span>
            </h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                    {t('editor.fields.targetAmount')}
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/30 dark:text-cream/30 text-sm font-semibold">
                      $
                    </span>
                    <input
                      type="number"
                      value={form.fundingGoal}
                      onChange={(e) => setForm((p) => ({ ...p, fundingGoal: Number(e.target.value) || 0 }))}
                      className="form-input pl-8 font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                    {t('editor.fields.startDate')}
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="form-input text-xs"
                  />
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                    {t('editor.fields.endDate')}
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="form-input text-xs"
                  />
                </div>

                {/* Progress preview card */}
                <div className="bg-sage/20 dark:bg-white/5 rounded-2xl p-4 border border-sage/40 dark:border-white/5 space-y-2">
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50">
                      {t('editor.currentProgress')}
                    </span>
                    <span className="text-xs font-bold text-forest dark:text-leaf">{progressPercent}%</span>
                  </div>
                  <div className="h-2 bg-white dark:bg-black/30 rounded-full overflow-hidden mb-1">
                    <div
                      className="h-full bg-forest rounded-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-ink/40 dark:text-cream/40">
                    {formatCurrency(form.raisedAmount)} {t('editor.funded')} {formatCurrency(form.fundingGoal)} • {daysLeft} {t('editor.daysLeft')}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Media */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-8 shadow-sm border border-ink/5 dark:border-white/10 space-y-6">
            <h2 className="serif text-xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
              <ImageIcon className="w-5 h-5 text-forest dark:text-leaf" />
              <span>{t('editor.tabs.media')}</span>
            </h2>

            {/* Image URL Input (BIZ-F06: valid URL <= 500 chars, no Data URL) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                Image URL (max 500 chars)
              </label>
              <input
                type="url"
                maxLength={500}
                value={form.coverImage}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    coverImage: e.target.value,
                    imageFileName: e.target.value ? 'External Image URL' : '',
                    imageFileSize: `${e.target.value.length} / 500 chars`,
                  }))
                }
                placeholder="https://images.unsplash.com/..."
                className="form-input text-xs font-mono"
              />
              <p className="text-[11px] text-ink/50 dark:text-cream/50 mt-1.5">
                Hỗ trợ URL ảnh công khai (http/https hoặc đường dẫn nội bộ `/...`). Tối đa 500 ký tự.
              </p>
            </div>

            {/* Current Image Details */}
            {form.coverImage && (
              <div className="mt-6 flex items-center gap-4 p-3 bg-cream/30 dark:bg-white/5 rounded-2xl border border-ink/5 dark:border-white/5">
                <img
                  src={form.coverImage}
                  alt="Featured preview"
                  className="w-20 h-20 rounded-xl object-cover shadow-xs shrink-0"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.src = '/classroom-library.jpg'
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-ink dark:text-cream truncate">
                    {form.imageFileName}
                  </p>
                  <p className="text-[10px] text-ink/40 dark:text-cream/40 mt-1">
                    {form.imageFileSize}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, coverImage: '', imageFileName: '', imageFileSize: '' }))}
                  className="p-2 text-ink/30 dark:text-cream/30 hover:text-red-500 transition cursor-pointer"
                  title={t('editor.removeImage')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>

          {/* Section 4: Content */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-8 shadow-sm border border-ink/5 dark:border-white/10 space-y-6">
            <h2 className="serif text-xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-forest dark:text-leaf" />
              <span>{t('editor.tabs.story')}</span>
            </h2>

            <div className="space-y-6">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50">
                    {t('editor.fields.shortDescription')}
                  </label>
                  <span className="text-[10px] text-ink/30 dark:text-cream/40">
                    {form.shortDescription.length} / 160
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={form.shortDescription}
                  onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                  placeholder={t('editor.fields.shortDescriptionPlaceholder')}
                  className="form-input text-xs sm:text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-ink/50 dark:text-cream/50 mb-2">
                  {t('editor.fields.fullStory')}
                </label>
                <div className="border border-ink/15 dark:border-white/15 rounded-2xl overflow-hidden shadow-inner">
                  {/* Rich editor toolbar */}
                  <div className="rich-editor-toolbar bg-cream/30 dark:bg-white/5 px-4 py-2 border-b border-ink/5 dark:border-white/10 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      title="Bold"
                      onClick={() => handleInsertMarkdown('**', '**')}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Italic"
                      onClick={() => handleInsertMarkdown('*', '*')}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Underline"
                      onClick={() => handleInsertMarkdown('<u>', '</u>')}
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-6 bg-ink/10 dark:bg-white/10 mx-2" />
                    <button
                      type="button"
                      title="Heading 1"
                      onClick={() => handleInsertMarkdown('# ')}
                    >
                      <span className="text-[10px] font-bold">H1</span>
                    </button>
                    <button
                      type="button"
                      title="Heading 2"
                      onClick={() => handleInsertMarkdown('## ')}
                    >
                      <span className="text-[10px] font-bold">H2</span>
                    </button>
                    <div className="w-px h-6 bg-ink/10 dark:bg-white/10 mx-2" />
                    <button
                      type="button"
                      title="Bullet List"
                      onClick={() => handleInsertMarkdown('- ')}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Link"
                      onClick={() => handleInsertMarkdown('[Link Title](https://...)')}
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Image"
                      onClick={() => handleInsertMarkdown('![Image Caption](https://...)')}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <textarea
                    rows={8}
                    value={form.longDescription}
                    onChange={(e) => setForm((p) => ({ ...p, longDescription: e.target.value }))}
                    placeholder={t('editor.fields.shortDescriptionPlaceholder')}
                    className="w-full p-6 text-sm leading-relaxed outline-none resize-none bg-transparent text-ink dark:text-cream"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Form Actions Footer */}
          <div className="flex items-center justify-between py-6">
            <button
              type="button"
              onClick={handleDelete}
              className="text-red-500 text-xs font-bold uppercase tracking-widest hover:underline cursor-pointer"
            >
              {t('editor.deleteCampaign')}
            </button>
            {autoSaveTime && (
              <div className="flex items-center gap-2 text-[11px] text-ink/50 dark:text-cream/60">
                <CheckCircle2 className="w-4 h-4 text-forest dark:text-leaf" />
                <span>Lần lưu thành công gần nhất: {autoSaveTime}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sidebar (Preview, Checklist, Publishing, SEO) */}
        <aside className="space-y-6">
          
          {/* Section 1: Live Card Preview */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] overflow-hidden shadow-sm border border-ink/5 dark:border-white/10">
            <div className="p-6 pb-2 border-b border-ink/5 dark:border-white/10">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink/40 dark:text-cream/40">
                {t('editor.liveCardPreview')}
              </h2>
            </div>
            <div className="p-6">
              <div className="rounded-2xl overflow-hidden bg-cream/40 dark:bg-white/5 border border-ink/5 dark:border-white/10">
                <img
                  src={form.coverImage || '/classroom-library.jpg'}
                  alt={form.title}
                  className="w-full h-32 object-cover"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.src = '/classroom-library.jpg'
                  }}
                />
                <div className="p-5">
                  <span className="text-[9px] font-bold text-forest dark:text-leaf uppercase tracking-wider bg-sage dark:bg-forest/20 px-2 py-0.5 rounded-full">
                    {form.category}
                  </span>
                  <h3 className="serif text-lg mt-2 leading-snug line-clamp-2 text-ink dark:text-cream">
                    {form.title || 'A classroom for every child'}
                  </h3>
                  <div className="mt-4 flex justify-between text-[10px]">
                    <span className="text-ink dark:text-cream">
                      <b className="text-ink dark:text-cream">{progressPercent}%</b> {t('editor.funded')}
                    </span>
                    <span className="text-ink/40 dark:text-cream/40">
                      ${(form.raisedAmount / 1000).toFixed(1)}k / ${(form.fundingGoal / 1000).toFixed(0)}k
                    </span>
                  </div>
                  <div className="h-1.5 bg-sage dark:bg-white/10 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-1.5 bg-forest rounded-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Completion Checklist */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-7 shadow-sm border border-ink/5 dark:border-white/10">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-6">
              {t('editor.completionChecklist')}
            </h2>
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-full grid place-items-center transition ${
                    checklist.hasTitleAndDesc
                      ? 'bg-forest text-white'
                      : 'bg-cream text-ink/20 border border-ink/10'
                  }`}
                >
                  {checklist.hasTitleAndDesc && <Check className="w-3 h-3" />}
                </span>
                <span className={`text-xs ${checklist.hasTitleAndDesc ? 'text-ink dark:text-cream' : 'text-ink/50 dark:text-cream/40'}`}>
                  {t('editor.checklistTitleDesc')}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-full grid place-items-center transition ${
                    checklist.hasImage
                      ? 'bg-forest text-white'
                      : 'bg-cream text-ink/20 border border-ink/10'
                  }`}
                >
                  {checklist.hasImage && <Check className="w-3 h-3" />}
                </span>
                <span className={`text-xs ${checklist.hasImage ? 'text-ink dark:text-cream' : 'text-ink/50 dark:text-cream/40'}`}>
                  {t('editor.checklistImage')}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-full grid place-items-center transition ${
                    checklist.hasGoal
                      ? 'bg-forest text-white'
                      : 'bg-cream text-ink/20 border border-ink/10'
                  }`}
                >
                  {checklist.hasGoal && <Check className="w-3 h-3" />}
                </span>
                <span className={`text-xs ${checklist.hasGoal ? 'text-ink dark:text-cream' : 'text-ink/50 dark:text-cream/40'}`}>
                  {t('editor.checklistGoal')}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-full grid place-items-center transition ${
                    checklist.hasDates
                      ? 'bg-forest text-white'
                      : 'bg-cream text-ink/20 border border-ink/10'
                  }`}
                >
                  {checklist.hasDates && <Check className="w-3 h-3" />}
                </span>
                <span className={`text-xs ${checklist.hasDates ? 'text-ink dark:text-cream' : 'text-ink/50 dark:text-cream/40'}`}>
                  {t('editor.checklistDates')}
                </span>
              </div>
            </div>

            <div className="mt-8">
              <div className="flex justify-between text-[10px] font-bold mb-2">
                <span className="text-ink/40 dark:text-cream/40">{t('editor.pageStrength')}</span>
                <span className="text-forest dark:text-leaf">{checklist.strength}%</span>
              </div>
              <div className="h-1.5 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-leaf rounded-full transition-all duration-500"
                  style={{ width: `${checklist.strength}%` }}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Publishing Options */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-7 shadow-sm border border-ink/5 dark:border-white/10">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink/40 dark:text-cream/40 mb-5">
              {t('editor.publishingOptions')}
            </h2>
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink dark:text-cream">{t('editor.publishImmediately')}</span>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, publishImmediately: !p.publishImmediately }))}
                  className={`w-10 h-5 rounded-full relative transition cursor-pointer ${
                    form.publishImmediately ? 'bg-forest' : 'bg-ink/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                      form.publishImmediately ? 'right-1' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-ink/5 dark:border-white/5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-ink/40 dark:text-cream/40 block mb-2">
                  {t('editor.notifyDonors')}
                </label>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={form.notifyEmail}
                    onChange={(e) => setForm((p) => ({ ...p, notifyEmail: e.target.checked }))}
                    className="accent-forest cursor-pointer rounded"
                  />
                  <span className="text-xs text-ink/70 dark:text-cream/70 group-hover:text-forest transition">
                    {t('editor.emailDonors')}
                  </span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={form.notifyFacebook}
                    onChange={(e) => setForm((p) => ({ ...p, notifyFacebook: e.target.checked }))}
                    className="accent-forest cursor-pointer rounded"
                  />
                  <span className="text-xs text-ink/70 dark:text-cream/70 group-hover:text-forest transition">
                    {t('editor.postFacebook')}
                  </span>
                </label>
              </div>
            </div>
          </section>

          {/* Section 4: SEO Score & SERP Snippet Preview */}
          <section className="bg-white dark:bg-[#1A231E] rounded-[24px] p-7 shadow-sm border border-ink/5 dark:border-white/10">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink/40 dark:text-cream/40">
                {t('editor.seoScore')}
              </h2>
              <span className={`text-[10px] px-2.5 py-0.5 font-bold rounded-full ${seoScore.color}`}>
                {seoScore.label}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[9px] font-bold uppercase text-ink/40 dark:text-cream/40 mb-1">
                  {t('editor.metaTitle')}
                </label>
                <input
                  type="text"
                  value={form.metaTitle}
                  onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))}
                  className="form-input text-xs"
                />
              </div>

              {/* SERP Snippet */}
              <div className="p-3 bg-cream/20 dark:bg-white/5 rounded-xl border border-ink/5 dark:border-white/5 space-y-1">
                <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 truncate hover:underline cursor-pointer">
                  {form.metaTitle || `${form.title || 'Campaign'} — Rooted Together`}
                </p>
                <p className="text-[9px] text-forest dark:text-leaf truncate">
                  rootedtogether.org/campaigns/{form.slug || 'campaign-preview'}
                </p>
                <p className="text-[9px] text-ink/50 dark:text-cream/60 line-clamp-2 leading-relaxed">
                  {form.shortDescription || 'Help us build safe, joyful spaces to learn for 500+ children in rural communities through eco-friendly classrooms.'}
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Preview Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl border border-ink/10">
            <div className="flex items-center justify-between border-b border-ink/10 pb-4">
              <h3 className="serif text-xl font-bold text-ink dark:text-cream">{t('editor.previewTitle')}</h3>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="text-xs font-bold text-ink/50 hover:text-ink cursor-pointer"
              >
                {t('common:modal.close', { defaultValue: 'Close' })}
              </button>
            </div>
            <div className="space-y-4">
              <img
                src={form.coverImage || '/classroom-library.jpg'}
                alt={form.title}
                className="w-full h-56 object-cover rounded-2xl"
              />
              <span className="inline-block px-3 py-1 rounded-full bg-sage text-forest text-xs font-bold uppercase tracking-wider">
                {form.category}
              </span>
              <h2 className="serif text-2xl font-bold text-ink dark:text-cream">{form.title}</h2>
              <p className="text-sm text-ink/70 dark:text-cream/70 leading-relaxed italic">
                "{form.shortDescription}"
              </p>
              <div className="p-4 rounded-xl bg-cream/40 dark:bg-white/5 border border-ink/5">
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>{t('editor.currentProgress')}: {progressPercent}%</span>
                  <span>{formatCurrency(form.raisedAmount)} / {formatCurrency(form.fundingGoal)}</span>
                </div>
                <div className="h-2 bg-sage rounded-full overflow-hidden">
                  <div className="h-full bg-forest" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
              <div className="text-xs text-ink/80 dark:text-cream/80 whitespace-pre-line leading-relaxed">
                {form.longDescription}
              </div>
            </div>
            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-5 py-2 rounded-full bg-forest text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {t('editor.donePreviewing')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminCampaignEditorPage
