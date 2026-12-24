import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  X,
  User,
  Mail,
  Phone,
  Sparkles,
  DollarSign,
  HeartHandshake,
  Check,
  FileText,
} from 'lucide-react'
import { toast } from 'sonner'

export interface DonorProfile {
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  totalDonated: number
  giftsCount: number
  averageGift: number
  frequency: 'Monthly' | 'Quarterly' | 'One-time' | 'Annual'
  lastGiftDate: string
  lastGiftAmount: number
  tier: 'Gold' | 'Silver' | 'Bronze' | 'Supporter'
  status: 'Active' | 'Inactive' | 'At-Risk'
  history: {
    campaign: string
    amount: number
    date: string
    status?: 'Success' | 'Pending'
  }[]
  interactions: {
    type: 'Email' | 'Phone' | 'Meeting'
    description: string
    date: string
  }[]
}

export interface InitialDonationPayload {
  amount: number
  causeId: number
  causeName: string
  paymentMethod: string
  referenceCode?: string
}

interface AddDonorModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (donor: DonorProfile, initialDonation?: InitialDonationPayload) => Promise<void> | void
  availableCampaigns?: { id: number; name: string }[]
}

const DEFAULT_CAMPAIGNS = [
  { id: 1, name: 'A classroom for every child (Education)' },
  { id: 2, name: 'Good food, strong futures (Child Nutrition)' },
  { id: 3, name: 'A place to put down roots (Livelihoods)' },
  { id: 4, name: 'Solar-Powered Clean Water Boreholes (Clean Water)' },
  { id: 5, name: 'Mobile Neonatal & Maternal Clinics (Healthcare)' },
  { id: 6, name: 'Highland Agroforestry (Environment)' },
]

export function AddDonorModal({
  isOpen,
  onClose,
  onSave,
  availableCampaigns = DEFAULT_CAMPAIGNS,
}: AddDonorModalProps) {
  const { t } = useTranslation(['admin', 'common'])

  // Form State
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active')
  const [frequency, setFrequency] = useState<'One-time' | 'Monthly' | 'Quarterly' | 'Annual'>('One-time')
  const [notes, setNotes] = useState('')

  // Initial Contribution Toggle State
  const [hasInitialDonation, setHasInitialDonation] = useState(false)
  const [amountStr, setAmountStr] = useState('100')
  const [selectedCauseId, setSelectedCauseId] = useState<number>(availableCampaigns[0]?.id || 1)
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer')
  const [referenceCode, setReferenceCode] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Handle keyboard ESC
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const calculateTier = (totalAmount: number): 'Gold' | 'Silver' | 'Bronze' | 'Supporter' => {
    if (totalAmount >= 1000) return 'Gold'
    if (totalAmount >= 500) return 'Silver'
    if (totalAmount >= 100) return 'Bronze'
    return 'Supporter'
  }

  const validate = (): boolean => {
    const errs: Record<string, string> = {}
    if (!name.trim()) {
      errs.name = 'Vui lòng nhập họ và tên nhà hảo tâm.'
    } else if (name.trim().length < 2) {
      errs.name = 'Tên phải chứa ít nhất 2 ký tự.'
    }

    if (!email.trim()) {
      errs.email = 'Vui lòng nhập địa chỉ email.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Địa chỉ email không đúng định dạng.'
    }

    if (hasInitialDonation) {
      const numAmount = Number(amountStr)
      if (isNaN(numAmount) || numAmount <= 0) {
        errs.amount = 'Số tiền đóng góp phải lớn hơn 0 USD.'
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    try {
      const donationAmount = hasInitialDonation ? Math.max(0, Number(amountStr) || 0) : 0
      const tier = calculateTier(donationAmount)
      const now = new Date()
      const formattedDate = `${now.getDate()} ${now.toLocaleString('default', { month: 'short' })}, ${now.getFullYear()}`

      const selectedCampaign = availableCampaigns.find((c) => c.id === Number(selectedCauseId))
      const campaignName = selectedCampaign?.name || 'Emergency Relief Reserve'
      const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name.trim())}&background=233B2B&color=fff`

      const newDonor: DonorProfile = {
        id: `donor-${Date.now()}`,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || '+84 (000) 000-000',
        avatar,
        totalDonated: donationAmount,
        giftsCount: donationAmount > 0 ? 1 : 0,
        averageGift: donationAmount,
        frequency,
        lastGiftDate: donationAmount > 0 ? 'Today' : '—',
        lastGiftAmount: donationAmount,
        tier,
        status,
        history:
          donationAmount > 0
            ? [
                {
                  campaign: campaignName,
                  amount: donationAmount,
                  date: `${formattedDate} • ${paymentMethod}`,
                  status: 'Success',
                },
              ]
            : [],
        interactions: [
          {
            type: 'Email',
            description: notes.trim()
              ? `Hồ sơ tạo mới. Ghi chú: ${notes.trim()}`
              : 'Hồ sơ nhà hảo tâm được khởi tạo trên hệ thống.',
            date: 'Vừa xong',
          },
        ],
      }

      let initialDonationPayload: InitialDonationPayload | undefined
      if (hasInitialDonation && donationAmount > 0) {
        initialDonationPayload = {
          amount: donationAmount,
          causeId: Number(selectedCauseId),
          causeName: campaignName,
          paymentMethod,
          referenceCode: referenceCode.trim() || `OFFLINE-${Date.now().toString().slice(-6)}`,
        }
      }

      await onSave(newDonor, initialDonationPayload)
      onClose()
    } catch (err: unknown) {
      console.error('Failed to save donor:', err)
      toast.error('Có lỗi xảy ra khi tạo nhà hảo tâm. Vui lòng thử lại.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-donor-title"
    >
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#1E2E24] rounded-3xl border border-sage/60 dark:border-white/10 shadow-2xl transition-all">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 sm:px-8 py-5 border-b border-sage/60 dark:border-white/10 bg-white/95 dark:bg-[#1E2E24]/95 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center">
              <User className="w-5 h-5" />
            </span>
            <div>
              <h2 id="add-donor-title" className="font-serif text-xl sm:text-2xl font-bold text-ink dark:text-cream leading-tight">
                {t('donations.addDonorModal.title')}
              </h2>
              <p className="text-xs text-ink/60 dark:text-cream/60 mt-0.5">
                {t('donations.addDonorModal.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full grid place-items-center text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream hover:bg-sage/40 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {/* 1. Identity & Contact */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-[.18em] text-forest dark:text-leaf flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Thông tin định danh & liên hệ</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.nameLabel')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 dark:text-cream/40" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
                    }}
                    placeholder={t('donations.addDonorModal.namePlaceholder')}
                    className={`w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border ${
                      errors.name ? 'border-rose-400 focus:border-rose-500' : 'border-sage/70 dark:border-white/10 focus:border-forest'
                    } outline-none text-ink dark:text-cream transition shadow-2xs`}
                  />
                </div>
                {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name}</p>}
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.emailLabel')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 dark:text-cream/40" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (errors.email) setErrors((prev) => ({ ...prev, email: '' }))
                    }}
                    placeholder={t('donations.addDonorModal.emailPlaceholder')}
                    className={`w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border ${
                      errors.email ? 'border-rose-400 focus:border-rose-500' : 'border-sage/70 dark:border-white/10 focus:border-forest'
                    } outline-none text-ink dark:text-cream transition shadow-2xs`}
                  />
                </div>
                {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email}</p>}
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="add-donor-phone" className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.phoneLabel')}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 dark:text-cream/40" />
                  <input
                    id="add-donor-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('donations.addDonorModal.phonePlaceholder')}
                    className="w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border border-sage/70 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs"
                  />
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.statusLabel')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border border-sage/70 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs cursor-pointer"
                >
                  <option value="Active">Đang hoạt động (Active)</option>
                  <option value="Inactive">Tạm ngưng (Inactive)</option>
                </select>
              </div>

              {/* Frequency */}
              <div>
                <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.frequencyLabel')}
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as 'One-time' | 'Monthly' | 'Quarterly' | 'Annual')}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border border-sage/70 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs cursor-pointer"
                >
                  <option value="One-time">Một lần (One-time)</option>
                  <option value="Monthly">Định kỳ hàng tháng (Monthly)</option>
                  <option value="Quarterly">Định kỳ hàng quý (Quarterly)</option>
                  <option value="Annual">Định kỳ hàng năm (Annual)</option>
                </select>
              </div>

              {/* Internal Notes */}
              <div>
                <label htmlFor="add-donor-notes" className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                  {t('donations.addDonorModal.notesLabel')}
                </label>
                <input
                  id="add-donor-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('donations.addDonorModal.notesPlaceholder')}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm bg-cream/30 dark:bg-white/5 border border-sage/70 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* 2. Optional Initial Contribution Toggle */}
          <div className="rounded-2xl border border-sage/70 dark:border-white/10 p-5 bg-cream/20 dark:bg-white/5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center">
                  <HeartHandshake className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink dark:text-cream">
                    {t('donations.addDonorModal.initialGiftTitle')}
                  </p>
                  <p className="text-xs text-ink/60 dark:text-cream/60">
                    {t('donations.addDonorModal.initialGiftDesc')}
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasInitialDonation}
                  onChange={(e) => setHasInitialDonation(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-ink/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-forest"></div>
              </label>
            </div>

            {hasInitialDonation && (
              <div className="pt-3 border-t border-sage/50 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-200">
                {/* Amount */}
                <div>
                  <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                    {t('donations.addDonorModal.amountLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-forest dark:text-leaf font-bold" />
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={amountStr}
                      onChange={(e) => {
                        setAmountStr(e.target.value)
                        if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }))
                      }}
                      className={`w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm font-semibold bg-white dark:bg-[#1E2E24] border ${
                        errors.amount ? 'border-rose-400 focus:border-rose-500' : 'border-sage/80 dark:border-white/10 focus:border-forest'
                      } outline-none text-ink dark:text-cream transition shadow-2xs`}
                    />
                  </div>
                  {errors.amount && <p className="text-xs text-rose-500 mt-1">{errors.amount}</p>}
                </div>

                {/* Campaign */}
                <div>
                  <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                    {t('donations.addDonorModal.campaignLabel')}
                  </label>
                  <select
                    value={selectedCauseId}
                    onChange={(e) => setSelectedCauseId(Number(e.target.value))}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm bg-white dark:bg-[#1E2E24] border border-sage/80 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs cursor-pointer line-clamp-1"
                  >
                    {availableCampaigns.map((camp) => (
                      <option key={camp.id} value={camp.id}>
                        {camp.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                    {t('donations.addDonorModal.paymentMethodLabel')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm bg-white dark:bg-[#1E2E24] border border-sage/80 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs cursor-pointer"
                  >
                    <option value="Bank Transfer">Chuyển khoản ngân hàng (Bank Transfer)</option>
                    <option value="Cash / In-person">Tiền mặt tại quỹ (Cash)</option>
                    <option value="Credit Card">Thẻ tín dụng / Ghi nợ (Credit Card)</option>
                    <option value="Corporate Grant">Tài trợ doanh nghiệp (Corporate)</option>
                  </select>
                </div>

                {/* Reference Code */}
                <div>
                  <label htmlFor="add-donor-reference-code" className="block text-xs font-semibold text-ink/80 dark:text-cream/80 mb-1.5">
                    {t('donations.addDonorModal.referenceLabel')}
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40 dark:text-cream/40" />
                    <input
                      id="add-donor-reference-code"
                      type="text"
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                      placeholder={t('donations.addDonorModal.referencePlaceholder')}
                      className="w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#1E2E24] border border-sage/80 dark:border-white/10 focus:border-forest outline-none text-ink dark:text-cream transition shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-sage/60 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-full border border-ink/15 dark:border-white/15 text-xs font-bold uppercase tracking-wider text-ink/70 dark:text-cream/70 hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer"
            >
              {t('donations.addDonorModal.cancelBtn')}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-forest hover:bg-ink text-white text-xs font-bold uppercase tracking-wider transition shadow-lg shadow-forest/20 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{t('donations.addDonorModal.submitting')}</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{t('donations.addDonorModal.submitBtn')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
