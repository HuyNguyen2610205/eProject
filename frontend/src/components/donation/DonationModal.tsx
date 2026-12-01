import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  X,
  Heart,
  ShieldCheck,
  CheckCircle2,
  CreditCard,
  Landmark,
  ArrowRight,
  Printer,
  Sparkles,
  QrCode,
  User,
} from 'lucide-react'
import { ROUTES } from '@/routes/route-paths'
import { Campaign, Donation } from '@/types/charity'
import { CAMPAIGN_ID_TO_CAUSE_ID } from '@/data/initialCharityData'
import { calculateEstimatedImpact, calculatePlatformFee, formatCurrency } from '@/utils/charityCalculations'
import { isValidCvv, isValidExpiryDate, isValidLuhn } from '@/utils/cardValidation'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { useDonationIdempotencyKey } from '@/hooks/useDonationIdempotencyKey'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { donationService } from '@/services/donationService'
import { toast } from 'sonner'
import axios from 'axios'

interface DonationModalProps {
  isOpen: boolean
  onClose: () => void
  campaigns: Campaign[]
  initialCampaignId?: string
  initialAmount?: number
  onDonationSuccess: (newDonation: Donation) => void
}

const PRESET_AMOUNTS = [25, 50, 100, 250, 500, 1000]

export const DonationModal: React.FC<DonationModalProps> = ({
  isOpen,
  onClose,
  campaigns,
  initialCampaignId,
  initialAmount = 50,
  onDonationSuccess,
}) => {
  const { t, i18n } = useTranslation(['donate', 'common'])
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const { getOrCreateKey, resetKey } = useDonationIdempotencyKey('donate-modal')
  const wasOpenRef = useRef(isOpen)

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    initialCampaignId || (campaigns[0]?.id ?? 'general')
  )
  const [frequency, setFrequency] = useState<'once' | 'monthly'>('once')
  const [amount, setAmount] = useState<number>(initialAmount)
  const [customAmount, setCustomAmount] = useState<string>('')
  const [coverFee, setCoverFee] = useState<boolean>(true)

  // Donor Details
  const [donorName, setDonorName] = useState<string>('')
  const [donorEmail, setDonorEmail] = useState<string>('')
  const [donorPhone, setDonorPhone] = useState<string>('')
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false)
  const [comment, setComment] = useState<string>('')

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'apple_pay' | 'bank'>('card')
  const [cardHolder, setCardHolder] = useState<string>('NGUYEN VAN HAO TAM')
  const [cardNumber, setCardNumber] = useState<string>('4242 4242 4242 4242')
  const [cardExp, setCardExp] = useState<string>('12/28')
  const [cardCvc, setCardCvc] = useState<string>('123')
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [createdDonation, setCreatedDonation] = useState<Donation | null>(null)

  // Auto-fill logged-in donor
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.fullName && !donorName) setDonorName(user.fullName)
      if (user.email && !donorEmail) setDonorEmail(user.email)
      if (user.phoneNumber && !donorPhone) setDonorPhone(user.phoneNumber)
    }
  }, [isAuthenticated, user, donorName, donorEmail, donorPhone])

  // Reset when opened or closed
  useEffect(() => {
    if (isOpen) {
      setStep(1)
      if (initialCampaignId) setSelectedCampaignId(initialCampaignId)
      if (initialAmount) setAmount(initialAmount)
      setCreatedDonation(null)
    } else if (wasOpenRef.current) {
      resetKey()
    }
    wasOpenRef.current = isOpen
  }, [isOpen, initialCampaignId, initialAmount, resetKey])

  // ESC đóng modal + khóa cuộn nền
  useModalDismiss(isOpen, onClose)

  if (!isOpen) return null

  const currentCampaign = campaigns.find((c) => c.id === selectedCampaignId)
  const activeAmount = customAmount ? parseFloat(customAmount.replace(/[^0-9]/g, '')) || 0 : amount
  const { fee, total } = calculatePlatformFee(activeAmount, coverFee)

  const handleSelectPreset = (val: number) => {
    setAmount(val)
    setCustomAmount('')
  }

  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '')
    setCustomAmount(raw)
  }

  const handleNextToDonorInfo = () => {
    if (activeAmount <= 0) return
    if (!isAuthenticated) {
      toast.info(
        i18n.language.startsWith('en')
          ? 'Please sign in or create an account to donate.'
          : 'Vui lòng đăng nhập hoặc tạo tài khoản để quyên góp.'
      )
      onClose()
      navigate(ROUTES.LOGIN, {
        state: {
          from: {
            pathname: ROUTES.DONATE,
            search: `?causeId=${selectedCampaignId}&amount=${activeAmount}`,
          },
        },
      })
      return
    }
    setStep(2)
  }

  const handleNextToPayment = (e: React.FormEvent) => {
    e.preventDefault()
    if (!donorName.trim() || !donorEmail.trim()) return
    setStep(3)
  }

  const handleCompleteDonation = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanCard = paymentMethod === 'card' ? cardNumber.replace(/[\s-]/g, '') : '4242424242424242'
    const cleanExp = paymentMethod === 'card' ? cardExp.trim() : '12/28'
    const cleanCvv = paymentMethod === 'card' ? cardCvc.trim() : '123'

    if (paymentMethod === 'card') {
      if (!isValidLuhn(cleanCard)) {
        toast.error(i18n.language.startsWith('en') ? 'Invalid 16-digit Luhn card number.' : 'Số thẻ phải gồm 16 chữ số đạt chuẩn Luhn.')
        return
      }
      if (!isValidExpiryDate(cleanExp)) {
        toast.error(i18n.language.startsWith('en') ? 'Card has expired or expiry date is invalid.' : 'Thẻ đã hết hạn hoặc định dạng MM/YY không hợp lệ.')
        return
      }
      if (!isValidCvv(cleanCvv)) {
        toast.error(i18n.language.startsWith('en') ? 'CVV must be 3 or 4 digits.' : 'Mã CVV phải gồm 3 hoặc 4 chữ số.')
        return
      }
    }

    setIsSubmitting(true)

    const causeIdNum = CAMPAIGN_ID_TO_CAUSE_ID[selectedCampaignId] || parseInt(selectedCampaignId, 10) || 1
    const finalDonorName = isAnonymous
      ? (i18n.language.startsWith('en') ? 'Anonymous Supporter' : 'Nhà hảo tâm ẩn danh')
      : donorName.trim()

    const idempotencyKey = getOrCreateKey({
      causeId: causeIdNum,
      amount: activeAmount,
      donorName: finalDonorName,
      donorEmail: donorEmail.trim(),
      donorPhone: donorPhone.trim(),
      notes: comment.trim(),
      paymentMethod: 'MockCard',
      cardLastFour: cleanCard.slice(-4),
    })

    try {
      const response = await donationService.donate({
        causeId: causeIdNum,
        donorName: finalDonorName,
        donorEmail: donorEmail.trim(),
        donorPhone: donorPhone.trim() || undefined,
        amount: activeAmount,
        notes: comment.trim() || undefined,
        idempotencyKey,
        cardHolderName: cardHolder.trim() || 'NGUYEN VAN HAO TAM',
        cardNumber: cleanCard,
        expiryDate: cleanExp,
        cvv: cleanCvv,
      })

      if (!response.success || !response.data) {
        resetKey()
        const isEnglish = i18n.language.startsWith('en')
        toast.error(response.message || (isEnglish ? 'Donation failed' : 'Giao dịch quyên góp không thành công'))
        return
      }

      resetKey()
      const receiptNum = response.data.transactionCode
      const campaignTitle = currentCampaign ? currentCampaign.title : t('causes.generalFund', { defaultValue: 'Quỹ Cứu trợ Thiện nguyện Chung' })

      const newDonation: Donation = {
        id: `don-${response.data.id}`,
        campaignId: selectedCampaignId,
        campaignTitle,
        donorName: finalDonorName,
        donorEmail: donorEmail.trim(),
        donorPhone: donorPhone.trim() || undefined,
        amount: activeAmount,
        tipAmount: fee,
        totalAmount: total,
        date: response.data.createdAt || new Date().toISOString(),
        frequency,
        paymentMethod,
        isAnonymous,
        comment: comment.trim() || undefined,
        status: 'completed',
        receiptNumber: receiptNum,
        cardLastFour: response.data.cardLastFour || cleanCard.slice(-4),
      }

      setCreatedDonation(newDonation)
      onDonationSuccess(newDonation)
      setStep(4)
    } catch (err: unknown) {
      console.error('Lỗi khi xử lý quyên góp:', err)
      const isEnglish = i18n.language.startsWith('en')
      const rateLimitMessage = getRateLimitErrorMessage(err, !isEnglish)
      if (rateLimitMessage) {
        toast.error(rateLimitMessage)
      } else if (axios.isAxiosError(err)) {
        if (err.response && [400, 409, 422].includes(err.response.status)) {
          resetKey()
        }
        const msg = err.response?.data?.message || err.response?.data?.errors?.[0]
        toast.error(msg || (isEnglish ? 'Donation failed' : 'Giao dịch quyên góp không thành công'))
      } else {
        toast.error(isEnglish ? 'Donation failed. Please try again.' : 'Không thể xử lý quyên góp. Vui lòng thử lại.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200 font-inter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-modal-title"
    >
      <div className="relative w-full max-w-lg bg-[#F5FBF3] dark:bg-[#171D18] rounded-3xl shadow-2xl border border-[#DEC0B7] dark:border-[#2C362F] overflow-hidden my-6 text-[#171D18] dark:text-[#ECF2EA]">
        
        {/* Header Strip */}
        <div className="px-6 py-4 border-b border-[#DEC0B7] dark:border-[#2C362F] flex items-center justify-between bg-[#EFF5ED] dark:bg-[#1A221C]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#3A674F] text-[#BCEECF] flex items-center justify-center font-bold text-xs shadow-xs">
              <Heart className="w-4 h-4 fill-[#BCEECF] text-[#BCEECF]" />
            </div>
            <div>
              <h3 id="donation-modal-title" className="text-sm font-bold font-serif text-[#171D18] dark:text-[#ECF2EA]">
                {t('form.title', { defaultValue: 'Phiếu Đóng Góp Thiện Nguyện' })}
              </h3>
              <span className="text-[11px] text-[#3A674F] dark:text-[#BCEECF] font-semibold block">
                {i18n.language.startsWith('en')
                  ? `Step ${step} of 4 · Verified 100% Transparency`
                  : `Bước ${step} / 4 · Minh bạch kiểm toán 100%`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4] dark:hover:text-[#ECF2EA] hover:bg-white/80 dark:hover:bg-[#202821] rounded-xl transition-colors cursor-pointer"
            aria-label="Đóng hộp thoại"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Cause & Amount Selection */}
        {step === 1 && (
          <div className="p-6 space-y-5">
            {!isAuthenticated && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                <User className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="flex-1">
                  <p className="font-semibold">
                    {i18n.language.startsWith('en') ? 'Account required to donate' : 'Cần tài khoản để quyên góp'}
                  </p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    {i18n.language.startsWith('en')
                      ? 'You can browse campaigns freely, but you must be signed in to submit a donation.'
                      : 'Bạn có thể xem chiến dịch tự do, nhưng cần đăng nhập để hoàn tất quyên góp.'}
                  </p>
                </div>
              </div>
            )}

            {/* Target Campaign Selector */}
            <div>
              <label className="block text-xs font-bold font-serif text-[#171D18] dark:text-[#ECF2EA] mb-1.5">
                {t('form.selectCause', { defaultValue: 'Chọn mục tiêu quyên góp' })}
              </label>
              <select
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                className="w-full text-xs font-medium bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl p-2.5 text-[#171D18] dark:text-[#ECF2EA] focus:outline-none focus:border-[#9F3C16] focus:ring-1 focus:ring-[#9F3C16]"
              >
                <option value="general">🌿 {t('causes.generalFund', { defaultValue: 'Quỹ Cứu trợ Thiện nguyện Chung (Ưu tiên khẩn cấp)' })}</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.category}] {c.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Frequency Segmented Buttons */}
            <div>
              <label className="block text-xs font-bold font-serif text-[#171D18] dark:text-[#ECF2EA] mb-1.5">
                {i18n.language.startsWith('en') ? 'Donation Frequency' : 'Tần suất đóng góp'}
              </label>
              <div className="grid grid-cols-2 gap-2 bg-[#EFF5ED] dark:bg-[#1A221C] p-1 rounded-xl border border-[#DEC0B7]/60 dark:border-[#2C362F]">
                <button
                  type="button"
                  onClick={() => setFrequency('once')}
                  className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    frequency === 'once'
                      ? 'bg-[#3A674F] text-white shadow-xs'
                      : 'text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
                  }`}
                >
                  {i18n.language.startsWith('en') ? 'One-Time Contribution' : 'Ủng hộ một lần'}
                </button>
                <button
                  type="button"
                  onClick={() => setFrequency('monthly')}
                  className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    frequency === 'monthly'
                      ? 'bg-[#3A674F] text-white shadow-xs'
                      : 'text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
                  }`}
                >
                  {i18n.language.startsWith('en') ? 'Monthly Patron (Sustained)' : 'Bảo trợ định kỳ hàng tháng'}
                </button>
              </div>
            </div>

            {/* Preset Amounts */}
            <div>
              <label className="block text-xs font-bold font-serif text-[#171D18] dark:text-[#ECF2EA] mb-1.5">
                {t('form.selectAmount', { defaultValue: 'Chọn số tiền ủng hộ ($ USD)' })}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-2.5">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleSelectPreset(amt)}
                    className={`py-2 px-1 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      amount === amt && !customAmount
                        ? 'border-[#9F3C16] bg-[#9F3C16]/10 text-[#9F3C16] dark:text-[#FFB59C] font-bold shadow-xs ring-1 ring-[#9F3C16]'
                        : 'border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] text-[#171D18] dark:text-[#ECF2EA] hover:border-[#9F3C16]'
                    }`}
                  >
                    {formatCurrency(amt, i18n.language)}
                  </button>
                ))}
              </div>

              {/* Custom input */}
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#9F3C16] dark:text-[#FFB59C]">
                  $
                </span>
                <input
                  type="text"
                  placeholder={t('form.customAmountPlaceholder', { defaultValue: 'Hoặc nhập số tiền khác...' })}
                  value={customAmount}
                  onChange={handleCustomChange}
                  className="w-full pl-8 pr-14 py-2.5 text-xs font-bold bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#9F3C16] dark:text-[#FFB59C] focus:outline-none focus:border-[#9F3C16] focus:ring-1 focus:ring-[#9F3C16]"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#57423B] dark:text-[#A1B0A4]">
                  USD
                </span>
              </div>
            </div>

            {/* Real-world Impact Card */}
            <div className="p-3.5 rounded-2xl bg-[#EFF5ED] dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] text-xs">
              <span className="font-bold text-[#3A674F] dark:text-[#BCEECF] flex items-center gap-1.5 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#3A674F]" />
                {i18n.language.startsWith('en') ? 'Estimated Human Impact:' : 'Ý nghĩa nhân văn ước tính:'}
              </span>
              <p className="text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                {calculateEstimatedImpact(activeAmount, currentCampaign?.category || 'Clean Water', i18n.language)}
              </p>
            </div>

            {/* Next Button */}
            <button
              type="button"
              onClick={handleNextToDonorInfo}
              disabled={activeAmount <= 0}
              className="w-full py-3 px-4 bg-[#9F3C16] hover:bg-[#BF542C] text-white disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{i18n.language.startsWith('en') ? 'Continue with' : 'Tiếp tục quyên góp'} {formatCurrency(activeAmount, i18n.language)}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Donor Info Form */}
        {step === 2 && (
          <form onSubmit={handleNextToPayment} className="p-6 space-y-4">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold font-serif text-[#171D18] dark:text-[#ECF2EA] flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#3A674F]" />
                <span>{t('form.donorInfoTitle', { defaultValue: 'Thông tin người quyên góp' })}</span>
              </h4>
              {isAuthenticated && (
                <span className="text-[10px] text-[#3A674F] dark:text-[#BCEECF] font-semibold">
                  {t('form.autoFilled', { defaultValue: '✓ Tự động điền' })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1">
                  {t('form.fullName', { defaultValue: 'Họ và tên' })} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full text-xs p-2.5 bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] focus:outline-none focus:border-[#9F3C16]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1">
                  {t('form.email', { defaultValue: 'Email nhận biên lai' })} <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full text-xs p-2.5 bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] focus:outline-none focus:border-[#9F3C16]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1">
                {t('form.phone', { defaultValue: 'Số điện thoại (tùy chọn)' })}
              </label>
              <input
                type="tel"
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                placeholder="0901234567"
                className="w-full text-xs p-2.5 bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] focus:outline-none focus:border-[#9F3C16]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#171D18] dark:text-[#ECF2EA] mb-1">
                {t('form.notes', { defaultValue: 'Lời nhắn gửi gắm (Tùy chọn)' })}
              </label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t('form.notesPlaceholder', { defaultValue: 'Chúc các em nhỏ luôn vui khỏe...' })}
                className="w-full text-xs p-2.5 bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] focus:outline-none focus:border-[#9F3C16] resize-none"
              />
            </div>

            {/* Checkboxes */}
            <div className="space-y-2 pt-1 border-t border-[#DEC0B7] dark:border-[#2C362F]">
              <label className="flex items-start gap-2 text-xs text-[#57423B] dark:text-[#A1B0A4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded border-[#DEC0B7] text-[#9F3C16] focus:ring-[#9F3C16] mt-0.5"
                />
                <span>{i18n.language.startsWith('en') ? 'Make my gift anonymous on public ledger' : 'Ẩn danh tính của tôi trên danh sách vinh danh công khai'}</span>
              </label>

              <label className="flex items-start gap-2 text-xs text-[#57423B] dark:text-[#A1B0A4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={coverFee}
                  onChange={(e) => setCoverFee(e.target.checked)}
                  className="rounded border-[#DEC0B7] text-[#9F3C16] focus:ring-[#9F3C16] mt-0.5"
                />
                <span>
                  {i18n.language.startsWith('en')
                    ? `Cover 3% payment processing fee (+${formatCurrency(fee, i18n.language)}) so 100% of my gift goes directly to the field`
                    : `Hỗ trợ 3% phụ phí hạ tầng (+${formatCurrency(fee, i18n.language)}) để 100% khoản đóng góp chuyển thẳng đến đối tượng thụ hưởng`}
                </span>
              </label>
            </div>

            <div className="pt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 py-2.5 text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] bg-[#EFF5ED] dark:bg-[#202821] border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#9F3C16] rounded-xl transition-colors cursor-pointer"
              >
                {t('actions.cancel', { defaultValue: 'Quay lại' })}
              </button>
              <button
                type="submit"
                className="w-2/3 py-2.5 text-xs font-bold uppercase text-white bg-[#9F3C16] hover:bg-[#BF542C] rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{i18n.language.startsWith('en') ? 'Proceed to Payment' : 'Tiếp tục thanh toán'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Payment Method & Review */}
        {step === 3 && (
          <form onSubmit={handleCompleteDonation} className="p-6 space-y-4">
            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  resetKey()
                  setPaymentMethod('card')
                }}
                className={`py-2.5 px-2 text-xs font-bold rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'border-[#9F3C16] bg-[#9F3C16]/10 text-[#9F3C16] dark:text-[#FFB59C] ring-1 ring-[#9F3C16]'
                    : 'border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] text-[#57423B] dark:text-[#A1B0A4]'
                }`}
              >
                <CreditCard className="w-4 h-4 text-[#9F3C16]" />
                <span>{i18n.language.startsWith('en') ? 'Credit Card' : 'Thẻ ngân hàng'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetKey()
                  setPaymentMethod('apple_pay')
                }}
                className={`py-2.5 px-2 text-xs font-bold rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  paymentMethod === 'apple_pay'
                    ? 'border-[#9F3C16] bg-[#9F3C16]/10 text-[#9F3C16] dark:text-[#FFB59C] ring-1 ring-[#9F3C16]'
                    : 'border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] text-[#57423B] dark:text-[#A1B0A4]'
                }`}
              >
                <QrCode className="w-4 h-4 text-[#9F3C16]" />
                <span>VietQR / MoMo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetKey()
                  setPaymentMethod('bank')
                }}
                className={`py-2.5 px-2 text-xs font-bold rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  paymentMethod === 'bank'
                    ? 'border-[#9F3C16] bg-[#9F3C16]/10 text-[#9F3C16] dark:text-[#FFB59C] ring-1 ring-[#9F3C16]'
                    : 'border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] text-[#57423B] dark:text-[#A1B0A4]'
                }`}
              >
                <Landmark className="w-4 h-4 text-[#9F3C16]" />
                <span>{i18n.language.startsWith('en') ? 'Bank Transfer' : 'Chuyển khoản'}</span>
              </button>
            </div>

            {/* Card Inputs */}
            {paymentMethod === 'card' && (
              <div className="space-y-3 bg-[#EFF5ED] dark:bg-[#1A221C] p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F]">
                <div>
                  <span className="text-xs font-serif font-bold text-[#171D18] dark:text-[#ECF2EA] block mb-2">
                    {t('form.cardPaymentTitle', { defaultValue: 'Thông tin thẻ thanh toán' })}
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {t('form.cardHolder', { defaultValue: 'Tên in trên thẻ' })}
                  </label>
                  <input
                    type="text"
                    required
                    value={cardHolder}
                    onChange={(e) => {
                      resetKey()
                      setCardHolder(e.target.value.toUpperCase())
                    }}
                    className="w-full text-xs p-2.5 bg-white dark:bg-[#121713] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {t('form.cardNumber', { defaultValue: 'Số thẻ (16 chữ số)' })}
                  </label>
                  <input
                    type="text"
                    required
                    value={cardNumber}
                    onChange={(e) => {
                      resetKey()
                      setCardNumber(e.target.value)
                    }}
                    className="w-full text-xs p-2.5 bg-white dark:bg-[#121713] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#57423B] dark:text-[#A1B0A4] mb-1">
                      {t('form.expiry', { defaultValue: 'Hạn thẻ (MM/YY)' })}
                    </label>
                    <input
                      type="text"
                      required
                      value={cardExp}
                      onChange={(e) => {
                        resetKey()
                        setCardExp(e.target.value)
                      }}
                      className="w-full text-xs p-2.5 bg-white dark:bg-[#121713] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#57423B] dark:text-[#A1B0A4] mb-1">
                      {t('form.cvv', { defaultValue: 'Mã CVV' })}
                    </label>
                    <input
                      type="password"
                      required
                      value={cardCvc}
                      onChange={(e) => {
                        resetKey()
                        setCardCvc(e.target.value)
                      }}
                      className="w-full text-xs p-2.5 bg-white dark:bg-[#121713] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl text-[#171D18] dark:text-[#ECF2EA] font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'apple_pay' && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] text-center space-y-2">
                <div className="w-28 h-28 mx-auto bg-[#EFF5ED] dark:bg-[#202821] rounded-2xl flex items-center justify-center border border-[#DEC0B7]/50">
                  <QrCode className="w-16 h-16 text-[#3A674F]" />
                </div>
                <p className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                  {i18n.language.startsWith('en')
                    ? 'Scan QR Code with banking app or e-wallet to complete donation.'
                    : 'Quét mã VietQR trên bất kỳ ứng dụng ngân hàng hoặc ví điện tử.'}
                </p>
              </div>
            )}

            {paymentMethod === 'bank' && (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] text-xs space-y-1.5">
                <div className="flex justify-between py-1 border-b border-[#DEC0B7]/40 dark:border-[#2C362F]">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{i18n.language.startsWith('en') ? 'Bank:' : 'Ngân hàng:'}</span>
                  <span className="font-bold text-[#171D18] dark:text-[#ECF2EA]">Vietcombank</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#DEC0B7]/40 dark:border-[#2C362F]">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{i18n.language.startsWith('en') ? 'Account Number:' : 'Số tài khoản:'}</span>
                  <span className="font-mono font-bold text-[#9F3C16] dark:text-[#FFB59C]">0011 0026 8888</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#DEC0B7]/40 dark:border-[#2C362F]">
                  <span className="text-[#57423B] dark:text-[#A1B0A4]">{i18n.language.startsWith('en') ? 'Account Name:' : 'Chủ tài khoản:'}</span>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">QUY ROOTED TOGETHER NGO VIETNAM</span>
                </div>
              </div>
            )}

            {/* Financial Summary */}
            <div className="bg-[#EFF5ED] dark:bg-[#1A221C] p-3.5 rounded-2xl space-y-1.5 text-xs border border-[#DEC0B7] dark:border-[#2C362F]">
              <div className="flex justify-between text-[#57423B] dark:text-[#A1B0A4]">
                <span>{i18n.language.startsWith('en') ? 'Base Gift:' : 'Tiền quyên góp:'}</span>
                <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{formatCurrency(activeAmount, i18n.language)}</span>
              </div>
              {coverFee && (
                <div className="flex justify-between text-[#57423B] dark:text-[#A1B0A4]">
                  <span>{i18n.language.startsWith('en') ? 'Processing Coverage (3%):' : 'Bảo trợ phụ phí hạ tầng (3%):'}</span>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{formatCurrency(fee, i18n.language)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#171D18] dark:text-[#ECF2EA] pt-1.5 border-t border-[#DEC0B7] dark:border-[#2C362F]">
                <span>{i18n.language.startsWith('en') ? 'Total Authorized' : 'Tổng thanh toán'} {frequency === 'monthly' ? (i18n.language.startsWith('en') ? '(Monthly)' : '(Hàng tháng)') : ''}:</span>
                <span className="text-[#9F3C16] dark:text-[#FFB59C] font-serif text-base">{formatCurrency(total, i18n.language)}</span>
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 py-2.5 text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] bg-[#EFF5ED] dark:bg-[#202821] border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#9F3C16] rounded-xl transition-colors cursor-pointer"
              >
                {t('actions.cancel', { defaultValue: 'Quay lại' })}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-2/3 py-2.5 text-xs font-bold uppercase text-white bg-[#9F3C16] hover:bg-[#BF542C] disabled:opacity-50 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <span>{t('form.processing', { defaultValue: 'Đang xử lý giao dịch...' })}</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-white" />
                    <span>{t('form.confirmDonate', { amount: formatCurrency(total, i18n.language), defaultValue: `Xác nhận ${formatCurrency(total, i18n.language)}` })}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Step 4: Tax Receipt & Confirmation */}
        {step === 4 && createdDonation && (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 bg-[#3A674F] text-[#BCEECF] rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8 text-[#BCEECF]" />
            </div>

            <div>
              <span className="text-[10px] tracking-widest text-[#9F3C16] dark:text-[#FFB59C] uppercase block mb-1 font-bold">
                {t('receipt.headerBadge', { defaultValue: 'BIÊN LAI ĐIỆN TỬ • 2026' })}
              </span>
              <h4 className="text-xl font-bold font-serif text-[#171D18] dark:text-[#ECF2EA]">
                {t('receipt.title', { defaultValue: 'Tri Ân Tấm Lòng Vàng' })}
              </h4>
              <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] mt-1 max-w-sm mx-auto leading-relaxed">
                {t('receipt.description', { defaultValue: 'Cảm ơn bạn đã đồng hành cùng HarvestHope. Đóng góp của bạn đã được ghi nhận vào quỹ điều phối cứu trợ.' })}
              </p>
            </div>

            {/* Official Electronic Receipt Slip */}
            <div className="bg-[#EFF5ED] dark:bg-[#1A221C] rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] p-4 text-left text-xs space-y-2">
              <div className="flex justify-between items-center pb-2 border-b border-[#DEC0B7] dark:border-[#2C362F]">
                <span className="font-bold font-serif text-[#171D18] dark:text-[#ECF2EA] uppercase tracking-wider text-[11px]">
                  {t('receipt.lookupCode', { defaultValue: 'MÃ GIAO DỊCH TRA CỨU' })}
                </span>
                <span className="font-mono text-[#9F3C16] dark:text-[#FFB59C] font-bold text-sm">{createdDonation.receiptNumber}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[#57423B] dark:text-[#A1B0A4] pt-1">
                <div>
                  <span className="text-[10px] text-[#57423B]/70 block">{t('receipt.donorName', { defaultValue: 'Người đóng góp:' })}</span>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{createdDonation.donorName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#57423B]/70 block">{t('receipt.timestamp', { defaultValue: 'Thời gian ghi nhận:' })}</span>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">
                    {new Date(createdDonation.date).toLocaleDateString(i18n.language.startsWith('en') ? 'en-US' : 'vi-VN')}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] text-[#57423B]/70 block">{t('receipt.targetCause', { defaultValue: 'Mục tiêu quyên góp:' })}</span>
                  <span className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">{createdDonation.campaignTitle}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#57423B]/70 block">{t('receipt.donatedAmount', { defaultValue: 'Số tiền ủng hộ:' })}</span>
                  <span className="font-bold text-[#9F3C16] dark:text-[#FFB59C] text-sm font-serif">{formatCurrency(createdDonation.totalAmount, i18n.language)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#57423B]/70 block">TRẠNG THÁI</span>
                  <span className="font-semibold text-[#3A674F] dark:text-[#BCEECF]">Đã quyết toán (Audited 100%)</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print?.()}
                className="w-1/2 py-2 px-3 text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] bg-white dark:bg-[#202821] border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#9F3C16] rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{i18n.language.startsWith('en') ? 'Print Receipt' : 'In biên lai'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-1/2 py-2 px-3 text-xs font-bold uppercase text-white bg-[#9F3C16] hover:bg-[#BF542C] rounded-xl transition-colors cursor-pointer"
              >
                {t('receipt.backHome', { defaultValue: 'Hoàn tất' })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
