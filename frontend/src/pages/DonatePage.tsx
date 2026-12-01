import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useDonationModal } from '@/context/DonationModalContext'
import { CAUSE_BASELINES, CAMPAIGN_ID_TO_CAUSE_ID, INITIAL_CAMPAIGNS } from '@/data/initialCharityData'
import { Cause, DonationResponse } from '@/types/donation'
import { Campaign } from '@/types/charity'
import { donationService } from '@/services/donationService'
import { formatCurrency, formatDate } from '@/utils/format'
import { calculateProgress } from '@/utils/charityCalculations'
import { isValidCvv, isValidExpiryDate, isValidLuhn } from '@/utils/cardValidation'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { useDonationIdempotencyKey } from '@/hooks/useDonationIdempotencyKey'
import { StoryDetailModal } from '@/components/causes/StoryDetailModal'
import { FooterSection } from '@/components/home/FooterSection'
import { ROUTES } from '@/routes/route-paths'
import { toast } from 'sonner'
import axios from 'axios'
import {
  HeartHandshake,
  Sparkles,
  MapPin,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Lock,
  EyeOff,
  CheckCircle,
  CircleCheck,
  CircleAlert,
  UserRound,
  CreditCard,
  WalletCards,
  Landmark,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Info,
  Sprout,
  Compass,
  RefreshCw,
  Quote,
  Link as LinkIcon,
  ArrowLeftRight,
  ChevronDown,
  BookOpen,
  Utensils,
  Briefcase,
  Droplets,
  HeartPulse,
  Trees,
  X,
} from 'lucide-react'

interface PresetAmountOption {
  value: number
  labelEn: string
  labelVi: string
}

const PRESET_AMOUNTS: PresetAmountOption[] = [
  { value: 10, labelEn: 'One meal', labelVi: 'Một bữa ăn' },
  { value: 25, labelEn: 'School supplies', labelVi: 'Đồ dùng học tập' },
  { value: 50, labelEn: 'One week of meals', labelVi: 'Bữa ăn cả tuần' },
  { value: 100, labelEn: 'Learning support', labelVi: 'Hỗ trợ học tập' },
  { value: 250, labelEn: 'A full classroom', labelVi: 'Trọn bộ lớp học' },
  { value: 500, labelEn: 'Lasting impact', labelVi: 'Tác động lâu dài' },
]

/** Tính toán thông điệp tác động tương ứng với số tiền ủng hộ */
function getImpactMessage(amount: number, isEn: boolean): string {
  if (isEn) {
    if (amount >= 500) return '$500 equips a classroom for a full year.'
    if (amount >= 250) return '$250 helps furnish a welcoming classroom.'
    if (amount >= 100) return '$100 gives a child learning support for a month.'
    if (amount >= 50) return '$50 feeds a family for a week.'
    if (amount >= 25) return '$25 fills a child’s backpack with school supplies.'
    return '$10 provides a nourishing meal for a child.'
  }
  if (amount >= 500) return '$500 trang bị hoàn chỉnh cho một lớp học trong cả năm học.'
  if (amount >= 250) return '$250 giúp sắm sửa bàn ghế, đồ dùng học tập cho một lớp học ấm cúng.'
  if (amount >= 100) return '$100 hỗ trợ học tập và dinh dưỡng cho một em nhỏ trong 1 tháng.'
  if (amount >= 50) return '$50 mang lại nguồn thực phẩm đủ chất cho một gia đình trong cả tuần.'
  if (amount >= 25) return '$25 trang bị một ba lô đầy đủ sách vở, dụng cụ học tập.'
  return '$10 mang lại bữa ăn ấm áp, đủ dưỡng chất cho một em nhỏ.'
}

// Định dạng số thẻ 16 chữ số có khoảng trắng (1234 5678 1234 5678)
function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16)
  const parts = []
  for (let i = 0; i < digits.length; i += 4) {
    parts.push(digits.slice(i, i + 4))
  }
  return parts.join(' ')
}

// Định dạng hạn thẻ MM/YY
function formatExpiryDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4)
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`
  }
  return digits
}

function getCauseIconAndColor(nameOrSlug: string, id: number) {
  const s = (nameOrSlug || '').toLowerCase()
  if (id === 1 || s.includes('classroom') || s.includes('education') || s.includes('stem')) {
    return { icon: BookOpen, color: 'bg-emerald-50 text-emerald-700' }
  }
  if (id === 2 || s.includes('food') || s.includes('nutrition') || s.includes('meals')) {
    return { icon: Utensils, color: 'bg-amber-50 text-amber-700' }
  }
  if (id === 3 || s.includes('roots') || s.includes('work') || s.includes('opportunity')) {
    return { icon: Briefcase, color: 'bg-orange-50 text-orange-700' }
  }
  if (id === 4 || s.includes('water') || s.includes('boreholes') || s.includes('turkana')) {
    return { icon: Droplets, color: 'bg-cyan-50 text-cyan-700' }
  }
  if (id === 5 || s.includes('clinics') || s.includes('cataract') || s.includes('health') || s.includes('neonatal')) {
    return { icon: HeartPulse, color: 'bg-rose-50 text-rose-700' }
  }
  if (id === 6 || s.includes('agroforestry') || s.includes('rainforest') || s.includes('climate')) {
    return { icon: Trees, color: 'bg-teal-50 text-teal-700' }
  }
  return { icon: HeartHandshake, color: 'bg-sage text-forest' }
}

export function DonatePage() {
  const { i18n } = useTranslation(['donate', 'common'])
  const isEn = i18n.language.startsWith('en')
  const [searchParams] = useSearchParams()
  const { user, isAuthenticated } = useAuth()
  const { getOrCreateKey, resetKey } = useDonationIdempotencyKey('donate-page')
  const { addDonation, campaigns: contextCampaigns } = useDonationModal()

  // Navigation steps: 2 = Choose your gift, 3 = Donor Information, 4 = Confirmation & Receipt
  const [step, setStep] = useState<2 | 3 | 4>(2)

  const [causes, setCauses] = useState<Cause[]>([])
  const [selectedCauseId, setSelectedCauseId] = useState<number>(1)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | undefined>(undefined)
  const [isCauseSelectorOpen, setIsCauseSelectorOpen] = useState(false)
  const causeSelectorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (causeSelectorRef.current && !causeSelectorRef.current.contains(e.target as Node)) {
        setIsCauseSelectorOpen(false)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsCauseSelectorOpen(false)
      }
    }
    if (isCauseSelectorOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isCauseSelectorOpen])

  // Donation Amount State (Step 2)
  const [amount, setAmount] = useState<number>(50)
  const [customAmountStr, setCustomAmountStr] = useState('50')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [frequency, setFrequency] = useState<'once' | 'monthly'>('once')

  // Donor Contact State (Step 3)
  const [donorName, setDonorName] = useState('')
  const [donorEmail, setDonorEmail] = useState('')
  const [donorPhone, setDonorPhone] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [notes, setNotes] = useState('')
  const [newsletterConsent, setNewsletterConsent] = useState(true)

  // Validation feedback state for Step 3
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)

  // Payment Method State
  const [paymentMethod, setPaymentMethod] = useState<'credit-card' | 'debit-card' | 'paypal' | 'bank-transfer'>('credit-card')
  const [cardHolderName, setCardHolderName] = useState('')
  const [cardNumberDisplay, setCardNumberDisplay] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [cvv, setCvv] = useState('')

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successDonation, setSuccessDonation] = useState<DonationResponse | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)
  const [activeStoryModalCampaign, setActiveStoryModalCampaign] = useState<Campaign | null>(null)

  // Newsletter in footer
  const [newsletterEmail, setNewsletterEmail] = useState('')

  // 1. Tải danh sách Causes từ backend và liên kết với query param
  useEffect(() => {
    async function initCauses() {
      try {
        const res = await donationService.getAllCauses()
        if (res.success && res.data && res.data.length > 0) {
          setCauses(res.data)

          const rawQuery =
            searchParams.get('campaignId') ||
            searchParams.get('causeId') ||
            searchParams.get('campaign') ||
            searchParams.get('cause')

          if (rawQuery) {
            // A. Kiểm tra xem rawQuery có khớp trực tiếp với Campaign nào không (id, slug, title)
            const matchedCampaign =
              contextCampaigns.find(
                (c) =>
                  c.id === rawQuery ||
                  (c.slug && c.slug.toLowerCase() === rawQuery.toLowerCase()) ||
                  c.title.toLowerCase() === rawQuery.toLowerCase()
              ) ||
              INITIAL_CAMPAIGNS.find(
                (c) =>
                  c.id === rawQuery ||
                  (c.slug && c.slug.toLowerCase() === rawQuery.toLowerCase()) ||
                  c.title.toLowerCase() === rawQuery.toLowerCase()
              )

            if (matchedCampaign) {
              setSelectedCampaignId(matchedCampaign.id)
              const mappedCauseId = CAMPAIGN_ID_TO_CAUSE_ID[matchedCampaign.id]
              const foundCause = res.data.find(
                (c) =>
                  c.id === mappedCauseId ||
                  (matchedCampaign.slug && c.slug.toLowerCase() === matchedCampaign.slug.toLowerCase()) ||
                  c.name.toLowerCase() === matchedCampaign.title.toLowerCase()
              )
              if (foundCause) {
                setSelectedCauseId(foundCause.id)
              } else if (mappedCauseId && res.data.some((c) => c.id === mappedCauseId)) {
                setSelectedCauseId(mappedCauseId)
              } else {
                setSelectedCauseId(res.data[0].id)
              }
            } else {
              // B. Nếu không khớp Campaign, kiểm tra xem có khớp trực tiếp với Cause nào không (id, slug, name)
              const parsed = parseInt(rawQuery, 10)
              const matchedCause = res.data.find(
                (c) =>
                  (!isNaN(parsed) && c.id === parsed) ||
                  c.slug.toLowerCase() === rawQuery.toLowerCase() ||
                  c.name.toLowerCase().includes(rawQuery.toLowerCase())
              )
              if (matchedCause) {
                setSelectedCauseId(matchedCause.id)
                const camp =
                  contextCampaigns.find((c) => CAMPAIGN_ID_TO_CAUSE_ID[c.id] === matchedCause.id) ||
                  INITIAL_CAMPAIGNS.find((c) => CAMPAIGN_ID_TO_CAUSE_ID[c.id] === matchedCause.id)
                if (camp) {
                  setSelectedCampaignId(camp.id)
                }
              } else {
                setSelectedCauseId(res.data[0].id)
                setSelectedCampaignId(INITIAL_CAMPAIGNS[0]?.id)
              }
            }
          } else {
            setSelectedCauseId(res.data[0].id)
            setSelectedCampaignId(INITIAL_CAMPAIGNS[0]?.id)
          }

          // Nhận số tiền từ query param nếu có
          const queryAmount = searchParams.get('amount')
          if (queryAmount) {
            const parsedAmt = parseInt(queryAmount, 10)
            if (!isNaN(parsedAmt) && parsedAmt > 0) {
              setAmount(parsedAmt)
              setCustomAmountStr(parsedAmt.toString())
            }
          }
        }
      } catch (err) {
        console.error('Không thể nạp danh sách causes:', err)
        const fallbackCauses: Cause[] = [
          {
            id: 1,
            name: 'A classroom for every child',
            slug: 'a-classroom-for-every-child',
            description: 'Building safe, joyful spaces to learn in rural communities.',
            isActive: true,
            displayOrder: 1,
            totalRaised: 0,
            totalDonationsCount: 0,
            createdAt: '2026-10-30T00:00:00Z',
          },
          {
            id: 2,
            name: 'Good food, strong futures',
            slug: 'good-food-strong-futures',
            description: 'Fresh meals and community gardens for growing families.',
            isActive: true,
            displayOrder: 2,
            totalRaised: 0,
            totalDonationsCount: 0,
            createdAt: '2026-10-30T00:00:00Z',
          },
          {
            id: 3,
            name: 'A place to put down roots',
            slug: 'a-place-to-put-down-roots',
            description: 'Skills training and dignified work for local families.',
            isActive: true,
            displayOrder: 3,
            totalRaised: 0,
            totalDonationsCount: 0,
            createdAt: '2026-10-30T00:00:00Z',
          },
        ]
        setCauses(fallbackCauses)
        setSelectedCauseId(1)
        setSelectedCampaignId(INITIAL_CAMPAIGNS[0]?.id)
      }
    }

    initCauses()
  }, [searchParams, contextCampaigns])

  // 2. Tự động điền thông tin nếu tài khoản đã đăng nhập
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.fullName && !donorName) setDonorName(user.fullName)
      if (user.email && !donorEmail) setDonorEmail(user.email)
    }
  }, [isAuthenticated, user, donorName, donorEmail])

  // 3. Tìm thông tin Campaign tương ứng
  const activeCause = useMemo(() => {
    return causes.find((c) => c.id === selectedCauseId) || causes[0] || null
  }, [causes, selectedCauseId])

  const activeCampaign = useMemo<Campaign | null>(() => {
    // 1. Nếu có campaign được chỉ định rõ ràng và khớp với Cause hiện tại, ưu tiên hiển thị
    if (selectedCampaignId) {
      const camp =
        contextCampaigns.find((c) => c.id === selectedCampaignId) ||
        INITIAL_CAMPAIGNS.find((c) => c.id === selectedCampaignId)
      if (camp) {
        if (!activeCause || CAMPAIGN_ID_TO_CAUSE_ID[camp.id] === activeCause.id) {
          return camp
        }
      }
    }

    // 2. Tìm campaign mặc định đại diện cho activeCause
    if (activeCause) {
      const matched =
        contextCampaigns.find((c) => CAMPAIGN_ID_TO_CAUSE_ID[c.id] === activeCause.id) ||
        INITIAL_CAMPAIGNS.find((c) => CAMPAIGN_ID_TO_CAUSE_ID[c.id] === activeCause.id)
      if (matched) return matched
    }

    return INITIAL_CAMPAIGNS[0]
  }, [selectedCampaignId, activeCause, contextCampaigns])

  const campaignTitle = activeCampaign?.title || activeCause?.name || 'A classroom for every child'
  const goalAmount = activeCampaign?.goalAmount || CAUSE_BASELINES[selectedCauseId]?.goal || 50000
  const raisedAmount = activeCause?.totalRaised ?? activeCampaign?.raisedAmount ?? 0
  const progressPercent = calculateProgress(raisedAmount, goalAmount)
  const campaignImage = activeCampaign?.coverImage || activeCause?.imageUrl || '/classroom-library.jpg'

  // Card brand identification
  const cardBrand = useMemo(() => {
    const raw = cardNumberDisplay.replace(/\s/g, '')
    if (raw.startsWith('4')) return 'VISA'
    if (/^(5[1-5]|2[2-7])/.test(raw)) return 'MASTERCARD'
    if (/^3[47]/.test(raw)) return 'AMEX'
    return 'CARD'
  }, [cardNumberDisplay])

  // Validation helpers
  const isEmailValid = useMemo(() => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail.trim())
  }, [donorEmail])

  const isFullNameValid = donorName.trim().length > 0

  // Handlers
  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '')
    setCustomAmountStr(raw)
    const parsed = parseInt(raw, 10)
    if (!isNaN(parsed)) {
      setAmount(parsed)
      if (parsed >= 1) setAmountError(null)
    } else {
      setAmount(0)
    }
  }

  const handleContinueToStep3 = () => {
    const num = Number(customAmountStr || amount)
    if (!num || num < 1) {
      setAmountError(
        isEn
          ? 'Please enter a donation amount of at least $1.'
          : 'Vui lòng chọn hoặc nhập số tiền quyên góp ít nhất $1.'
      )
      return
    }
    setAmount(num)
    setAmountError(null)
    setStep(3)
    window.scrollTo({ top: 100, behavior: 'smooth' })
  }

  const handleFillDemoCard = () => {
    resetKey()
    setCardHolderName('MAYA THOMPSON')
    setCardNumberDisplay('4242 4242 4242 4242')
    setExpiryDate('12/28')
    setCvv('888')
    if (!donorName) setDonorName('Maya Thompson')
    if (!donorEmail) setDonorEmail('maya@example.com')
    if (!donorPhone) setDonorPhone('+1 (555) 019-2834')
    toast.success(isEn ? 'Demo information filled!' : 'Đã điền thông tin mẫu!')
  }

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    resetKey()
    setCardNumberDisplay(formatCardNumber(e.target.value))
  }

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    resetKey()
    setExpiryDate(formatExpiryDate(e.target.value))
  }

  const handleCopyTransactionCode = () => {
    const code = successDonation?.transactionCode || 'RT-99827-BC'
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    toast.success(isEn ? 'Transaction code copied to clipboard!' : 'Đã sao chép mã giao dịch!')
    setTimeout(() => setCopiedCode(false), 2500)
  }

  const handlePrintReceipt = () => {
    window.print()
  }

  const handleShareSocial = (platform: 'facebook' | 'twitter' | 'linkedin' | 'copy') => {
    const shareUrl = `${window.location.origin}${ROUTES.DONATE}?causeId=${selectedCauseId}`
    const shareText = isEn
      ? `I just supported "${campaignTitle}" on Rooted Together. Join me in planting seeds of change!`
      : `Tôi vừa ủng hộ chiến dịch "${campaignTitle}" tại Rooted Together. Hãy cùng chung tay lan tỏa!`

    if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank')
    } else if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`, '_blank')
    } else if (platform === 'linkedin') {
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`, '_blank')
    } else {
      navigator.clipboard.writeText(shareUrl)
      toast.success(isEn ? 'Campaign link copied to clipboard!' : 'Đã sao chép liên kết vào clipboard!')
    }
  }

  const handleBecomeMonthlyDonor = () => {
    setFrequency('monthly')
    setSuccessDonation(null)
    setStep(2)
    toast.success(
      isEn
        ? 'Switched to monthly giving! Choose your recurring impact.'
        : 'Đã chuyển sang chế độ quyên góp hàng tháng!'
    )
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setHasAttemptedSubmit(true)
    setErrorMessage(null)

    if (!donorName.trim()) {
      setErrorMessage(isEn ? 'Please enter your full name.' : 'Vui lòng nhập họ và tên của bạn.')
      return
    }

    if (!isEmailValid) {
      setErrorMessage(isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập địa chỉ email hợp lệ.')
      return
    }

    if (amount < 1) {
      setErrorMessage(isEn ? 'Minimum donation is $1 USD.' : 'Số tiền quyên góp tối thiểu là $1 USD.')
      return
    }

    // Nếu chọn Credit Card / Debit Card, yêu cầu thông tin thẻ
    let cleanCardNumber = cardNumberDisplay.replace(/\s/g, '')
    let validCardHolder = cardHolderName.trim()
    let validExpiry = expiryDate.trim()
    let validCvv = cvv.trim()

    if (paymentMethod === 'credit-card' || paymentMethod === 'debit-card') {
      if (!validCardHolder) {
        setErrorMessage(isEn ? 'Please enter cardholder name.' : 'Vui lòng nhập tên chủ thẻ thanh toán.')
        return
      }

      if (!isValidLuhn(cleanCardNumber)) {
        setErrorMessage(
          isEn
            ? 'Card number must be 16 digits and pass Luhn validation.'
            : 'Số thẻ thanh toán phải gồm 16 chữ số và hợp lệ theo thuật toán Luhn.'
        )
        return
      }

      if (!isValidExpiryDate(validExpiry)) {
        setErrorMessage(
          isEn
            ? 'Card has expired or expiry date format is invalid (MM/YY).'
            : 'Thẻ thanh toán đã hết hạn hoặc định dạng MM/YY không hợp lệ.'
        )
        return
      }

      if (!isValidCvv(validCvv)) {
        setErrorMessage(isEn ? 'CVV security code must be 3 or 4 digits.' : 'Mã bảo mật CVV phải gồm 3 hoặc 4 chữ số.')
        return
      }
    } else {
      // Demo fallback cho PayPal và Bank Transfer (Luhn valid)
      cleanCardNumber = '4242424242424242'
      validCardHolder = donorName.toUpperCase()
      validExpiry = '12/28'
      validCvv = '888'
    }

    setIsSubmitting(true)
    const effectiveDonorName = isAnonymous ? (isEn ? 'Anonymous Supporter' : 'Nhà Hảo Tâm Ẩn Danh') : donorName.trim()
    const idempotencyKey = getOrCreateKey({
      causeId: Number(selectedCauseId),
      amount,
      donorName: effectiveDonorName,
      donorEmail: donorEmail.trim(),
      donorPhone: donorPhone.trim(),
      notes: notes.trim(),
      paymentMethod: 'MockCard',
      cardLastFour: cleanCardNumber.slice(-4),
    })

    try {
      const response = await donationService.donate({
        causeId: Number(selectedCauseId),
        donorName: isAnonymous ? (isEn ? 'Anonymous Supporter' : 'Nhà Hảo Tâm Ẩn Danh') : donorName.trim(),
        donorEmail: donorEmail.trim(),
        donorPhone: donorPhone.trim() || undefined,
        amount,
        notes: notes.trim() || undefined,
        idempotencyKey,
        cardHolderName: validCardHolder,
        cardNumber: cleanCardNumber,
        expiryDate: validExpiry,
        cvv: validCvv,
      })

      if (response.success && response.data) {
        resetKey()
        setSuccessDonation(response.data)
        setStep(4)
        toast.success(isEn ? 'Donation successful! Thank you for your kindness.' : 'Quyên góp thành công! Cảm ơn tấm lòng của bạn.')

        const causeIdNum = Number(response.data.causeId || selectedCauseId)
        const targetCampId = CAUSE_BASELINES[causeIdNum]?.campaignId || 'camp-edu-classroom'

        addDonation({
          id: response.data.id,
          campaignId: targetCampId,
          campaignTitle: response.data.causeName || campaignTitle,
          donorName: isAnonymous ? (isEn ? 'Anonymous Supporter' : 'Nhà Hảo Tâm Ẩn Danh') : response.data.donorName,
          donorEmail: response.data.donorEmail,
          donorPhone: response.data.donorPhone || undefined,
          amount: response.data.amount,
          tipAmount: 0,
          totalAmount: response.data.amount,
          date: response.data.createdAt,
          frequency,
          paymentMethod: paymentMethod === 'paypal' ? 'paypal' : paymentMethod === 'bank-transfer' ? 'bank_transfer' : 'card',
          isAnonymous,
          status: 'completed',
          receiptNumber: response.data.transactionCode,
          cardLastFour: response.data.cardLastFour || cleanCardNumber.slice(-4),
        })

        // Tải lại để cập nhật số tiền quyên góp thời gian thực
        donationService
          .getAllCauses()
          .then((res) => {
            if (res.success && res.data) setCauses(res.data)
          })
          .catch(() => {})

        window.scrollTo({ top: 100, behavior: 'smooth' })
      } else {
        resetKey()
        setErrorMessage(response.message || (isEn ? 'Payment processing failed.' : 'Giao dịch quyên góp không thành công.'))
      }
    } catch (err: unknown) {
      const rateLimitMessage = getRateLimitErrorMessage(err, !isEn)
      if (rateLimitMessage) {
        setErrorMessage(rateLimitMessage)
      } else if (axios.isAxiosError(err)) {
        // Chỉ cấp key mới nếu Backend trả lỗi nghiệp vụ/xung đột (400/409/422);
        // giữ nguyên key nếu mất mạng / timeout / 5xx để người dùng retry an toàn.
        if (err.response && [400, 409, 422].includes(err.response.status)) {
          resetKey()
        }
        if (err.response?.data?.message) {
          setErrorMessage(err.response.data.message)
        } else if (err.response?.data?.errors) {
          const errList = Object.values(err.response.data.errors).flat()
          setErrorMessage(errList.join(' '))
        } else {
          setErrorMessage(isEn ? 'Connection error. Please try again.' : 'Không thể kết nối đến máy chủ quyên góp.')
        }
      } else {
        setErrorMessage(isEn ? 'An unexpected error occurred.' : 'Đã có lỗi xảy ra trong quá trình xử lý.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      toast.error(isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập địa chỉ email hợp lệ.')
      return
    }
    toast.success(isEn ? 'Subscribed to our newsletter successfully!' : 'Đăng ký nhận bản tin thành công! Cảm ơn bạn.')
    setNewsletterEmail('')
  }

  // Effective donation data for Step 4
  const effectiveDonation = useMemo(() => {
    return (
      successDonation || {
        id: 99827,
        causeId: selectedCauseId,
        causeName: campaignTitle,
        donorName: isAnonymous ? (isEn ? 'Anonymous Supporter' : 'Nhà Hảo Tâm Ẩn Danh') : donorName || 'Maya Thompson',
        donorEmail: donorEmail || 'maya@example.com',
        donorPhone: donorPhone || undefined,
        amount: amount || 50,
        transactionCode: 'RT-99827-BC',
        cardLastFour: cardNumberDisplay.replace(/\s/g, '').slice(-4) || '4242',
        createdAt: new Date().toISOString(),
      }
    )
  }, [successDonation, selectedCauseId, campaignTitle, isAnonymous, isEn, donorName, donorEmail, donorPhone, amount, cardNumberDisplay])

  return (
    <div className="min-h-screen bg-cream text-ink font-sans selection:bg-sage selection:text-ink">
      
      {/* =========================================================================
          STEP 4: DONATION CONFIRMATION SUCCESS (Theo chuẩn thiết kế mẫu Step 4)
      ========================================================================== */}
      {step === 4 ? (
        <main className="pt-32 pb-24 overflow-hidden relative">
          {/* Confetti Celebration Particles */}
          <div className="confetti" style={{ left: '10%', animationDelay: '0.2s' }}></div>
          <div className="confetti" style={{ left: '30%', animationDelay: '1.2s', background: '#2D7B56' }}></div>
          <div className="confetti" style={{ left: '50%', animationDelay: '0.7s' }}></div>
          <div className="confetti" style={{ left: '70%', animationDelay: '1.5s', background: '#2D7B56' }}></div>
          <div className="confetti" style={{ left: '90%', animationDelay: '0.4s' }}></div>

          <section className="max-w-5xl mx-auto px-6 lg:px-10">
            {/* Top Celebration Hero */}
            <div className="max-w-2xl mx-auto text-center mb-12">
              <div className="flex flex-col items-center gap-6 rise">
                <div className="w-24 h-24 rounded-full bg-forest text-white grid place-items-center shadow-xl shadow-forest/20 relative">
                  <CheckCircle className="w-12 h-12 text-white" />
                  <div className="absolute -inset-2 rounded-full border-2 border-forest/20 animate-ping pointer-events-none"></div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[.2em] text-forest mb-4">
                    {isEn ? 'Step 4 of 4 — Complete' : 'Bước 4 / 4 — Hoàn tất'}
                  </p>
                  <div className="h-1.5 w-48 bg-sage rounded-full mx-auto mb-8 overflow-hidden">
                    <div className="h-full w-full bg-forest rounded-full transition-all duration-1000"></div>
                  </div>
                  <h1 className="font-serif text-5xl md:text-7xl tracking-tight leading-tight mb-6">
                    {isEn ? (
                      <>
                        Thank you for your <br />
                        <span className="text-forest">generosity.</span>
                      </>
                    ) : (
                      <>
                        Tri ân tấm lòng <br />
                        <span className="text-forest">hảo tâm của bạn.</span>
                      </>
                    )}
                  </h1>
                  <p className="text-xl text-ink/70 leading-relaxed max-w-lg mx-auto">
                    {isEn
                      ? 'Your contribution is planting the seeds of change. Because of you, a child has a safer place to learn and a brighter future to imagine.'
                      : 'Đóng góp của bạn đang gieo mầm hy vọng cho tương lai. Nhờ có bạn, các em nhỏ có một mái trường an toàn để học tập và vươn tới ước mơ.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 2-Column Grid: Receipt & Impact */}
            <div className="grid lg:grid-cols-2 gap-8 items-start">
              
              {/* Left Column: Official Donation Receipt */}
              <div className="bg-white rounded-3xl p-8 md:p-10 shadow-sm border border-sage/50 rise">
                <div className="flex items-center justify-between mb-8 pb-6 border-b border-ink/5">
                  <h2 className="font-serif text-2xl text-ink font-bold">
                    {isEn ? 'Donation Receipt' : 'Biên lai quyên góp'}
                  </h2>
                  <button
                    onClick={handlePrintReceipt}
                    className="flex items-center gap-2 text-sm font-semibold text-forest hover:text-ink transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isEn ? 'Download PDF' : 'In / Tải PDF'}</span>
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-end">
                    <span className="text-sm text-ink/50 font-medium">
                      {isEn ? 'Amount Donated' : 'Số tiền ủng hộ'}
                    </span>
                    <span className="font-serif text-4xl text-forest font-bold">
                      ${effectiveDonation.amount}.00
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-y-6 pt-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-earth mb-1">
                        {isEn ? 'Campaign' : 'Chiến dịch'}
                      </p>
                      <p className="text-sm font-semibold text-ink line-clamp-2">
                        {effectiveDonation.causeName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-earth mb-1">
                        {isEn ? 'Date' : 'Ngày thực hiện'}
                      </p>
                      <p className="text-sm font-semibold text-ink">
                        {formatDate(effectiveDonation.createdAt, i18n.language)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-earth mb-1">
                        {isEn ? 'Transaction ID' : 'Mã giao dịch'}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-mono text-ink/60 select-all font-semibold">
                          #{effectiveDonation.transactionCode}
                        </p>
                        <button
                          type="button"
                          onClick={handleCopyTransactionCode}
                          className="p-1 text-ink/40 hover:text-forest transition cursor-pointer"
                          title="Copy"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-forest" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-earth mb-1">
                        {isEn ? 'Payment Method' : 'Phương thức'}
                      </p>
                      <p className="text-sm font-semibold flex items-center gap-1.5 text-ink">
                        <CreditCard className="w-4 h-4 text-forest" />
                        <span>
                          {paymentMethod === 'paypal'
                            ? 'PayPal'
                            : paymentMethod === 'bank-transfer'
                            ? 'Bank Wire'
                            : `Card ending in ${effectiveDonation.cardLastFour || '4242'}`}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-10 p-5 rounded-2xl bg-sage/30 border border-sage/50">
                  <div className="flex gap-4 items-start">
                    <Info className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <p className="text-xs leading-5 text-ink/60">
                      {isEn ? (
                        <>
                          A tax-deductible receipt has been sent to{' '}
                          <strong className="text-ink font-semibold">{effectiveDonation.donorEmail}</strong>.
                          Rooted Together is a registered 501(c)(3) nonprofit organization.
                        </>
                      ) : (
                        <>
                          Biên lai khấu trừ thuế hợp lệ đã được gửi đến hòm thư{' '}
                          <strong className="text-ink font-semibold">{effectiveDonation.donorEmail}</strong>.
                          Rooted Together là tổ chức phi lợi nhuận hoạt động vì cộng đồng.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Dynamic Impact & Social Sharing */}
              <div className="space-y-6">
                
                {/* Green Impact Card with Watermark */}
                <div className="rounded-3xl bg-forest text-white p-8 relative overflow-hidden shadow-lg shadow-forest/10">
                  <Sprout className="absolute -bottom-10 -right-10 w-44 h-44 text-white/10 pointer-events-none" />
                  
                  <h3 className="font-serif text-2xl mb-4 font-bold">
                    {isEn ? `The impact of your $${effectiveDonation.amount}` : `Ý nghĩa từ khoản quyên góp $${effectiveDonation.amount}`}
                  </h3>
                  
                  <p className="text-white/80 leading-7 mb-6 text-sm">
                    {isEn
                      ? 'Your gift will provide a week of nourishing daily meals for a child, ensuring they have the energy and focus they need to thrive in school.'
                      : 'Món quà của bạn mang lại những bữa ăn đủ dinh dưỡng, giúp các em nhỏ có đủ năng lượng và sự tập trung để học tập mỗi ngày.'}
                  </p>

                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-white/20 grid place-items-center text-xs font-bold text-white shrink-0">
                        1
                      </span>
                      <span className="text-sm font-medium">
                        {isEn ? 'Weekly nutritional support' : 'Hỗ trợ dinh dưỡng hàng tuần'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-white/20 grid place-items-center text-xs font-bold text-white shrink-0">
                        2
                      </span>
                      <span className="text-sm font-medium">
                        {isEn ? 'Increased classroom attendance' : 'Nâng cao tỷ lệ đến trường'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-white/20 grid place-items-center text-xs font-bold text-white shrink-0">
                        3
                      </span>
                      <span className="text-sm font-medium">
                        {isEn ? 'Community health improvement' : 'Cải thiện sức khỏe cộng đồng'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-white/10">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-white/80">{isEn ? 'Campaign Progress' : 'Tiến độ chiến dịch'}</span>
                      <span className="font-semibold text-white">
                        {formatCurrency(raisedAmount, i18n.language)} {isEn ? 'of' : 'trên'} {formatCurrency(goalAmount, i18n.language)}
                      </span>
                    </div>
                    <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-earth transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Share Your Impact Card */}
                <div className="rounded-3xl bg-white border border-sage p-7 shadow-sm">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-earth mb-3">
                    {isEn ? 'Share your impact' : 'Lan tỏa tấm lòng'}
                  </h3>
                  <p className="text-sm text-ink/60 mb-5">
                    {isEn
                      ? 'Inspire others to give by sharing why you supported this campaign.'
                      : 'Truyền cảm hứng cho bạn bè bằng cách chia sẻ chiến dịch ý nghĩa này.'}
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {/* Facebook */}
                    <button
                      type="button"
                      onClick={() => handleShareSocial('facebook')}
                      className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1877F2] text-white hover:opacity-90 transition cursor-pointer"
                      title="Share on Facebook"
                      aria-label="Share on Facebook"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </button>

                    {/* Twitter/X */}
                    <button
                      type="button"
                      onClick={() => handleShareSocial('twitter')}
                      className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1DA1F2] text-white hover:opacity-90 transition cursor-pointer"
                      title="Share on Twitter"
                      aria-label="Share on Twitter"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.936 9.936 0 0024 4.59z" />
                      </svg>
                    </button>

                    {/* LinkedIn */}
                    <button
                      type="button"
                      onClick={() => handleShareSocial('linkedin')}
                      className="flex items-center justify-center w-10 h-10 rounded-full bg-[#0A66C2] text-white hover:opacity-90 transition cursor-pointer"
                      title="Share on LinkedIn"
                      aria-label="Share on LinkedIn"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                      </svg>
                    </button>

                    {/* Copy Link */}
                    <button
                      type="button"
                      onClick={() => handleShareSocial('copy')}
                      className="flex items-center justify-center w-10 h-10 rounded-full bg-forest text-white hover:opacity-90 transition cursor-pointer"
                      title="Copy Link"
                      aria-label="Copy Link"
                    >
                      <LinkIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Where Do You Want to Go Next? Section */}
            <div className="mt-20 flex flex-col items-center rise text-center">
              <h3 className="font-serif text-3xl mb-8 font-bold text-ink">
                {isEn ? 'Where do you want to go next?' : 'Bạn muốn làm gì tiếp theo?'}
              </h3>
              
              <div className="flex flex-wrap justify-center gap-4">
                <Link
                  to={ROUTES.CAMPAIGNS}
                  className="inline-flex items-center gap-2 rounded-full bg-forest px-8 py-4 text-white font-semibold hover:bg-ink transition shadow-lg shadow-forest/20"
                >
                  <span>{isEn ? 'Explore other campaigns' : 'Khám phá các chiến dịch khác'}</span>
                  <Compass className="w-5 h-5" />
                </Link>

                <button
                  type="button"
                  onClick={handleBecomeMonthlyDonor}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-8 py-4 text-ink font-semibold hover:border-forest hover:text-forest transition cursor-pointer"
                >
                  <span>{isEn ? 'Become a monthly donor' : 'Trở thành người ủng hộ định kỳ'}</span>
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>

              <Link
                to={ROUTES.HOME}
                className="mt-8 text-sm font-semibold text-ink/40 hover:text-forest transition underline decoration-sage underline-offset-4"
              >
                {isEn ? 'Back to Homepage' : 'Quay về Trang chủ'}
              </Link>
            </div>

            {/* Sarah J. Testimonial / Quote Box */}
            <div className="mt-24 max-w-2xl mx-auto rounded-3xl bg-sage/40 p-8 sm:p-10 border border-sage/60 shadow-sm">
              <div className="flex flex-col md:flex-row gap-8 items-center text-center md:text-left">
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-sm shrink-0">
                  <img
                    src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80"
                    alt="Sarah J., Program Director"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = 'https://i.pravatar.cc/150?u=sarah'
                    }}
                  />
                </div>
                <div>
                  <Quote className="w-8 h-8 text-earth mb-2 mx-auto md:mx-0" />
                  <p className="font-serif text-xl leading-relaxed italic text-ink/80">
                    {isEn
                      ? '"Your gift isn’t just a number—it’s a belief in a child’s potential. On behalf of the entire Rooted Together team and the families we serve, thank you for being the change."'
                      : '"Món quà của bạn không chỉ là một con số—đó là niềm tin trao gửi cho tương lai của các em nhỏ. Thay mặt toàn thể đội ngũ Rooted Together, cảm ơn bạn đã cùng kiến tạo thay đổi."'}
                  </p>
                  <p className="mt-4 font-bold text-sm text-ink">
                    Sarah J.{' '}
                    <span className="text-ink/40 font-normal">
                      {isEn ? '— Program Director' : '— Giám đốc Chương trình'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* =========================================================================
            STEPS 2 & 3: DONATION FLOW (Gift Selection & Donor Information)
        ========================================================================== */
        <main className="pt-28 md:pt-36 pb-24">
          <section className="max-w-6xl mx-auto px-6 lg:px-10">
            
            {/* Top Hero Heading */}
            <div className="max-w-3xl mx-auto text-center rise">
              {step === 2 && (
                <>
                  <h1 className="font-serif text-5xl md:text-6xl leading-tight tracking-tight text-ink">
                    {isEn ? (
                      <>
                        Every gift helps a<br />
                        <span className="text-forest">family move forward.</span>
                      </>
                    ) : (
                      <>
                        Mỗi đóng góp giúp một<br />
                        <span className="text-forest">gia đình vươn lên.</span>
                      </>
                    )}
                  </h1>
                  <p className="mt-4 text-lg text-ink/65 max-w-xl mx-auto">
                    {isEn ? (
                      <>
                        Choose an amount to support{' '}
                        <strong className="text-ink font-semibold">{campaignTitle}</strong>. Your
                        generosity turns into real opportunity for children in rural communities.
                      </>
                    ) : (
                      <>
                        Lựa chọn mức quyên góp để đồng hành cùng{' '}
                        <strong className="text-ink font-semibold">{campaignTitle}</strong>. Tấm lòng
                        của bạn biến thành cơ hội tương lai tươi sáng cho các em nhỏ.
                      </>
                    )}
                  </p>
                </>
              )}

              {step === 3 && (
                <>
                  <h1 className="font-serif text-5xl md:text-6xl leading-tight tracking-tight text-ink">
                    {isEn ? 'Your information' : 'Thông tin người ủng hộ'}
                  </h1>
                  <p className="mt-4 text-lg text-ink/65">
                    {isEn
                      ? 'Almost there. Tell us where to send your donation receipt.'
                      : 'Gần hoàn tất rồi. Hãy cho chúng tôi biết nơi gửi biên lai quyên góp của bạn.'}
                  </p>
                </>
              )}
            </div>

            {/* 4-Step Stepper Component */}
            <div className="mt-10 flex items-center justify-center gap-3 text-sm font-semibold text-forest">
              {/* Step 1: Campaign */}
              <span className="flex items-center gap-2">
                <span className="grid place-items-center w-8 h-8 rounded-full bg-forest text-white">
                  <Check className="w-4 h-4" />
                </span>
                <span className="hidden sm:inline">{isEn ? 'Campaign' : 'Chiến dịch'}</span>
              </span>

              <span className={`w-8 sm:w-10 h-px ${step >= 2 ? 'bg-forest' : 'bg-ink/15'}`} />

              {/* Step 2: Donation */}
              <span className="flex items-center gap-2">
                {step > 2 ? (
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-forest text-white">
                    <Check className="w-4 h-4" />
                  </span>
                ) : (
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-forest text-white">2</span>
                )}
                <span className={`hidden sm:inline ${step >= 2 ? 'text-forest' : 'text-ink/35'}`}>
                  {isEn ? 'Donation' : 'Đóng góp'}
                </span>
              </span>

              <span className={`w-8 sm:w-10 h-px ${step >= 3 ? 'bg-forest' : 'bg-ink/15'}`} />

              {/* Step 3: Your information */}
              <span className="flex items-center gap-2">
                {step === 3 ? (
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-forest text-white">3</span>
                ) : (
                  <span className="grid place-items-center w-8 h-8 rounded-full border border-ink/15 text-ink/35">3</span>
                )}
                <span className={`hidden sm:inline ${step >= 3 ? 'text-forest' : 'text-ink/35'}`}>
                  {isEn ? 'Your information' : 'Thông tin'}
                </span>
              </span>

              <span className="w-8 sm:w-10 h-px bg-ink/15" />

              {/* Step 4: Confirmation */}
              <span className="flex items-center gap-2 text-ink/35">
                <span className="grid place-items-center w-8 h-8 rounded-full border border-ink/15 text-ink/35">4</span>
                <span className="hidden sm:inline">{isEn ? 'Confirmation' : 'Biên lai'}</span>
              </span>
            </div>

            {/* Main 2-Column Responsive Layout */}
            <div className="mt-12 grid lg:grid-cols-[1fr_360px] gap-8 items-start">
              
              {/* Left Column: Form Steps */}
              <div>
                {/* STEP 2: Choose Your Gift */}
                {step === 2 && (
                  <section
                    className="bg-white rounded-3xl p-7 md:p-10 shadow-sm border border-sage/60 rise"
                    aria-labelledby="amount-heading"
                  >
                    <div className="flex items-start justify-between gap-4 mb-7 border-b border-ink/10 pb-7">
                      <div>
                        <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
                          {isEn ? 'Step 2 of 4' : 'Bước 2 / 4'}
                        </p>
                        <h2 id="amount-heading" className="font-serif text-3xl mt-2 text-ink font-bold">
                          {isEn ? 'How much would you like to give?' : 'Bạn muốn đóng góp bao nhiêu?'}
                        </h2>
                        <p className="text-sm text-ink/55 mt-2">
                          {isEn
                            ? 'Select a gift amount or specify your own custom contribution.'
                            : 'Lựa chọn mức ủng hộ phù hợp hoặc tự nhập số tiền bạn mong muốn.'}
                        </p>
                      </div>
                      <div className="hidden sm:grid place-items-center w-12 h-12 rounded-2xl bg-sage text-forest shrink-0">
                        <HeartHandshake className="w-6 h-6" />
                      </div>
                    </div>

                    {/* Preset Buttons Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="group" aria-label="Preset donation amounts">
                      {PRESET_AMOUNTS.map((preset) => {
                        const isSelected = amount === preset.value
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() => {
                              setAmount(preset.value)
                              setCustomAmountStr(preset.value.toString())
                              setAmountError(null)
                            }}
                            className={`min-h-[76px] rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                              isSelected
                                ? 'border-forest bg-sage text-ink shadow-sm font-semibold'
                                : 'border-sage bg-cream text-ink hover:border-forest hover:bg-sage/60'
                            }`}
                          >
                            <span className="block font-serif text-2xl text-ink font-bold">
                              ${preset.value}
                            </span>
                            <span className="text-xs text-ink/55">
                              {isEn ? preset.labelEn : preset.labelVi}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Custom Amount Input */}
                    <div className="mt-7">
                      <label htmlFor="custom-amount" className="block text-sm font-semibold mb-2 text-ink">
                        {isEn ? 'Or enter a custom amount' : 'Hoặc nhập số tiền tùy chọn ($ USD)'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-ink/45">
                          $
                        </span>
                        <input
                          id="custom-amount"
                          type="number"
                          min="1"
                          inputMode="decimal"
                          placeholder={isEn ? 'Enter amount' : 'Nhập số tiền'}
                          value={customAmountStr}
                          onChange={handleCustomAmountChange}
                          className={`w-full rounded-xl border border-ink/15 bg-cream/40 py-3.5 pl-10 pr-4 text-xl font-semibold text-ink outline-none transition ${
                            amountError
                              ? 'border-red-500 focus:ring-4 focus:ring-red-500/10'
                              : 'focus:border-forest focus:ring-4 focus:ring-forest/10'
                          }`}
                          aria-describedby="amount-error"
                        />
                      </div>
                      {amountError && (
                        <p id="amount-error" className="mt-2 text-xs text-red-700 flex items-center gap-1 font-medium" role="alert">
                          <CircleAlert className="w-3.5 h-3.5" />
                          <span>{amountError}</span>
                        </p>
                      )}
                    </div>

                    {/* Giving Frequency Selector */}
                    <div className="mt-6 pt-6 border-t border-ink/10 flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-ink/75">
                        {isEn ? 'Giving frequency' : 'Tần suất đóng góp'}:
                      </span>
                      <div className="flex bg-cream/70 p-1 rounded-full border border-sage">
                        <button
                          type="button"
                          onClick={() => setFrequency('once')}
                          className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                            frequency === 'once'
                              ? 'bg-forest text-white shadow-sm'
                              : 'text-ink/70 hover:text-ink'
                          }`}
                        >
                          {isEn ? 'One-time' : 'Một lần'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFrequency('monthly')}
                          className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                            frequency === 'monthly'
                              ? 'bg-forest text-white shadow-sm'
                              : 'text-ink/70 hover:text-ink'
                          }`}
                        >
                          {isEn ? 'Monthly' : 'Hàng tháng'}
                        </button>
                      </div>
                    </div>

                    {/* Continue Button */}
                    <button
                      id="continue-button"
                      type="button"
                      onClick={handleContinueToStep3}
                      className="mt-8 w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest px-7 py-4 text-white font-semibold hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer text-base"
                    >
                      <span>{isEn ? 'Continue to donor details' : 'Tiếp tục điền thông tin đóng góp'}</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>

                    <p className="text-center text-xs text-ink/45 mt-4 flex items-center justify-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-forest" />
                      <span>{isEn ? 'Secure, encrypted donation' : 'Giao dịch bảo mật và mã hóa an toàn'}</span>
                    </p>
                  </section>
                )}

                {/* STEP 3: Donor Details & Payment */}
                {step === 3 && (
                  <form
                    id="donor-information-form"
                    onSubmit={handleSubmit}
                    noValidate
                    className="bg-white rounded-3xl p-7 md:p-10 shadow-sm border border-sage/60 rise space-y-6"
                  >
                    {/* Form Header */}
                    <div className="flex items-start justify-between gap-4 border-b border-ink/10 pb-7">
                      <div>
                        <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
                          {isEn ? 'Step 3 of 4' : 'Bước 3 / 4'}
                        </p>
                        <h2 className="font-serif text-3xl mt-2 text-ink font-bold">
                          {isEn ? 'Donor details' : 'Chi tiết người ủng hộ'}
                        </h2>
                        <p className="text-sm text-ink/55 mt-2">
                          {isEn ? 'Fields marked with ' : 'Các trường đánh dấu '}
                          <span className="text-earth font-bold">*</span>
                          {isEn ? ' are required.' : ' là bắt buộc.'}
                        </p>
                      </div>
                      <div className="hidden sm:grid place-items-center w-12 h-12 rounded-2xl bg-sage text-forest shrink-0">
                        <UserRound className="w-6 h-6" />
                      </div>
                    </div>

                    {/* Error Notification */}
                    {errorMessage && (
                      <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center gap-2">
                        <CircleAlert className="w-4 h-4 shrink-0 text-red-600" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    {/* Donor Contact Inputs */}
                    <div className="space-y-6">
                      {/* Full Name */}
                      <div>
                        <label htmlFor="full-name" className="block text-sm font-semibold mb-2 text-ink">
                          {isEn ? 'Full name' : 'Họ và tên'}{' '}
                          <span className="text-earth font-bold">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="full-name"
                            name="fullName"
                            type="text"
                            required
                            autoComplete="name"
                            placeholder={isEn ? 'e.g. Maya Thompson' : 'Ví dụ: Maya Thompson'}
                            value={donorName}
                            onChange={(e) => setDonorName(e.target.value)}
                            className={`w-full rounded-xl border bg-cream/40 px-4 py-3.5 text-sm outline-none transition placeholder:text-ink/35 ${
                              hasAttemptedSubmit && !isFullNameValid
                                ? 'border-red-500 focus:ring-4 focus:ring-red-500/10'
                                : 'border-ink/15 focus:border-forest focus:ring-4 focus:ring-forest/10'
                            }`}
                          />
                        </div>
                        {hasAttemptedSubmit && !isFullNameValid && (
                          <p className="mt-2 text-xs text-red-700 flex items-center gap-1 font-medium">
                            <CircleAlert className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Please enter your full name.' : 'Vui lòng nhập họ và tên của bạn.'}</span>
                          </p>
                        )}
                      </div>

                      {/* Email Address */}
                      <div>
                        <label htmlFor="email" className="block text-sm font-semibold mb-2 text-ink">
                          {isEn ? 'Email address' : 'Địa chỉ email'}{' '}
                          <span className="text-earth font-bold">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="email"
                            name="email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={donorEmail}
                            onChange={(e) => setDonorEmail(e.target.value)}
                            className={`w-full rounded-xl border bg-cream/40 px-4 py-3.5 pr-11 text-sm outline-none transition placeholder:text-ink/35 ${
                              hasAttemptedSubmit && !isEmailValid
                                ? 'border-red-500 focus:ring-4 focus:ring-red-500/10'
                                : isEmailValid
                                ? 'border-forest focus:ring-4 focus:ring-forest/10'
                                : 'border-ink/15 focus:border-forest focus:ring-4 focus:ring-forest/10'
                            }`}
                          />
                          {isEmailValid && (
                            <CircleCheck className="absolute right-4 top-1/2 -translate-y-1/2 text-forest w-5 h-5 pointer-events-none" />
                          )}
                        </div>
                        {isEmailValid ? (
                          <p className="mt-2 text-xs text-forest flex items-center gap-1 font-medium">
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {isEn
                                ? "Looks good — we'll send your receipt here."
                                : 'Chính xác — chúng tôi sẽ gửi biên lai đến hòm thư này.'}
                            </span>
                          </p>
                        ) : (
                          hasAttemptedSubmit && (
                            <p className="mt-2 text-xs text-red-700 flex items-center gap-1 font-medium">
                              <CircleAlert className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập email hợp lệ.'}</span>
                            </p>
                          )
                        )}
                      </div>

                      {/* Phone Number */}
                      <div>
                        <label htmlFor="phone" className="block text-sm font-semibold mb-2 text-ink">
                          {isEn ? 'Phone number' : 'Số điện thoại'}{' '}
                          <span className="text-ink/35 font-normal">
                            {isEn ? '(optional)' : '(tùy chọn)'}
                          </span>
                        </label>
                        <input
                          id="phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+1 (555) 000-0000"
                          value={donorPhone}
                          onChange={(e) => setDonorPhone(e.target.value)}
                          className="w-full rounded-xl border border-ink/15 bg-cream/40 px-4 py-3.5 text-sm outline-none transition focus:border-forest focus:ring-4 focus:ring-forest/10 placeholder:text-ink/35"
                        />
                      </div>

                      {/* Payment Method Selector */}
                      <fieldset>
                        <legend className="block text-sm font-semibold mb-3 text-ink">
                          {isEn ? 'Payment method' : 'Phương thức thanh toán'}{' '}
                          <span className="text-earth font-bold">*</span>
                        </legend>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <label
                            className={`relative flex items-center gap-3 rounded-xl p-4 cursor-pointer transition ${
                              paymentMethod === 'credit-card'
                                ? 'border-2 border-forest bg-sage/60 font-semibold text-ink shadow-sm'
                                : 'border border-ink/15 bg-cream/40 text-ink/80 hover:border-forest hover:bg-sage/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="paymentMethod"
                              value="credit-card"
                              checked={paymentMethod === 'credit-card'}
                              onChange={() => {
                                resetKey()
                                setPaymentMethod('credit-card')
                              }}
                              className="accent-[#2D7B56] w-4 h-4 cursor-pointer"
                            />
                            <CreditCard className="w-5 h-5 text-forest" />
                            <span className="text-sm font-semibold">Credit Card</span>
                          </label>

                          <label
                            className={`flex items-center gap-3 rounded-xl p-4 cursor-pointer transition ${
                              paymentMethod === 'debit-card'
                                ? 'border-2 border-forest bg-sage/60 font-semibold text-ink shadow-sm'
                                : 'border border-ink/15 bg-cream/40 text-ink/80 hover:border-forest hover:bg-sage/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="paymentMethod"
                              value="debit-card"
                              checked={paymentMethod === 'debit-card'}
                              onChange={() => {
                                resetKey()
                                setPaymentMethod('debit-card')
                              }}
                              className="accent-[#2D7B56] w-4 h-4 cursor-pointer"
                            />
                            <CreditCard className="w-5 h-5 text-ink/60" />
                            <span className="text-sm font-semibold">Debit Card</span>
                          </label>

                          <label
                            className={`flex items-center gap-3 rounded-xl p-4 cursor-pointer transition ${
                              paymentMethod === 'paypal'
                                ? 'border-2 border-forest bg-sage/60 font-semibold text-ink shadow-sm'
                                : 'border border-ink/15 bg-cream/40 text-ink/80 hover:border-forest hover:bg-sage/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="paymentMethod"
                              value="paypal"
                              checked={paymentMethod === 'paypal'}
                              onChange={() => {
                                resetKey()
                                setPaymentMethod('paypal')
                              }}
                              className="accent-[#2D7B56] w-4 h-4 cursor-pointer"
                            />
                            <WalletCards className="w-5 h-5 text-ink/60" />
                            <span className="text-sm font-semibold">PayPal</span>
                          </label>

                          <label
                            className={`flex items-center gap-3 rounded-xl p-4 cursor-pointer transition ${
                              paymentMethod === 'bank-transfer'
                                ? 'border-2 border-forest bg-sage/60 font-semibold text-ink shadow-sm'
                                : 'border border-ink/15 bg-cream/40 text-ink/80 hover:border-forest hover:bg-sage/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="paymentMethod"
                              value="bank-transfer"
                              checked={paymentMethod === 'bank-transfer'}
                              onChange={() => {
                                resetKey()
                                setPaymentMethod('bank-transfer')
                              }}
                              className="accent-[#2D7B56] w-4 h-4 cursor-pointer"
                            />
                            <Landmark className="w-5 h-5 text-ink/60" />
                            <span className="text-sm font-semibold">Bank Transfer</span>
                          </label>
                        </div>
                      </fieldset>

                      {/* Card Details (khi chọn Credit hoặc Debit Card) */}
                      {(paymentMethod === 'credit-card' || paymentMethod === 'debit-card') && (
                        <div className="space-y-4 pt-3 border-t border-ink/10 bg-cream/30 p-5 rounded-2xl border">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
                              <CreditCard className="w-4 h-4" />
                              <span>{isEn ? 'Card details' : 'Chi tiết thẻ thanh toán'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={handleFillDemoCard}
                              className="text-xs font-semibold text-earth hover:text-forest transition underline cursor-pointer"
                            >
                              {isEn ? '⚡ Fill sample card' : '⚡ Điền thẻ mẫu'}
                            </button>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold mb-1 text-ink/80">
                              {isEn ? 'Cardholder name *' : 'Tên in trên thẻ *'}
                            </label>
                            <input
                              type="text"
                              required
                              value={cardHolderName}
                              onChange={(e) => {
                                resetKey()
                                setCardHolderName(e.target.value.toUpperCase())
                              }}
                              placeholder="MAYA THOMPSON"
                              className="w-full rounded-xl border border-ink/15 bg-white py-3 px-3.5 text-sm font-semibold tracking-wider text-ink outline-none focus:border-forest uppercase"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-xs font-semibold text-ink/80">
                                {isEn ? 'Card number (16 digits) *' : 'Số thẻ (16 số) *'}
                              </label>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sage text-forest uppercase tracking-wider">
                                {cardBrand}
                              </span>
                            </div>
                            <input
                              type="text"
                              required
                              maxLength={19}
                              value={cardNumberDisplay}
                              onChange={handleCardNumberChange}
                              placeholder="4242 4242 4242 4242"
                              className="w-full rounded-xl border border-ink/15 bg-white py-3 px-3.5 text-sm font-mono font-semibold tracking-wider text-ink outline-none focus:border-forest"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-semibold mb-1 text-ink/80">
                                {isEn ? 'Expiry date (MM/YY) *' : 'Hạn thẻ (MM/YY) *'}
                              </label>
                              <input
                                type="text"
                                required
                                maxLength={5}
                                value={expiryDate}
                                onChange={handleExpiryChange}
                                placeholder="12/28"
                                className="w-full rounded-xl border border-ink/15 bg-white py-3 px-3.5 text-sm font-mono font-semibold text-center text-ink outline-none focus:border-forest"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold mb-1 text-ink/80">
                                {isEn ? 'CVV Code *' : 'Mã CVV *'}
                              </label>
                              <input
                                type="password"
                                required
                                maxLength={4}
                                value={cvv}
                                onChange={(e) => {
                                  resetKey()
                                  setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                                }}
                                placeholder="888"
                                className="w-full rounded-xl border border-ink/15 bg-white py-3 px-3.5 text-sm font-mono font-semibold text-center text-ink outline-none focus:border-forest"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* PayPal Box */}
                      {paymentMethod === 'paypal' && (
                        <div className="p-5 rounded-2xl bg-sage/40 border border-sage text-sm space-y-2">
                          <p className="font-semibold text-forest flex items-center gap-2">
                            <WalletCards className="w-4 h-4" />
                            <span>PayPal Sandbox Instant Transfer</span>
                          </p>
                          <p className="text-xs text-ink/70 leading-relaxed">
                            {isEn
                              ? 'You will be securely routed through PayPal’s donation bridge. Your payment details are protected by buyer governance.'
                              : 'Hệ thống sẽ đồng bộ ủy quyền qua cổng PayPal. Bạn có thể nhấn Tiếp tục để hoàn tất giao dịch thử nghiệm ngay lập tức.'}
                          </p>
                        </div>
                      )}

                      {/* Bank Transfer Box */}
                      {paymentMethod === 'bank-transfer' && (
                        <div className="p-5 rounded-2xl bg-sage/40 border border-sage text-sm space-y-2">
                          <p className="font-semibold text-forest flex items-center gap-2">
                            <Landmark className="w-4 h-4" />
                            <span>Rooted Together Global Treasury</span>
                          </p>
                          <p className="text-xs text-ink/70 leading-relaxed">
                            Bank: <strong>Rooted Together Philanthropy Trust</strong> • Account: <strong>8829-0192-3849</strong><br />
                            Memo Code: <strong>RT-{selectedCauseId}-{amount}</strong>
                          </p>
                        </div>
                      )}

                      {/* Checkboxes: Newsletter & Anonymous */}
                      <div className="space-y-3 pt-2">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="newsletter"
                            checked={newsletterConsent}
                            onChange={(e) => setNewsletterConsent(e.target.checked)}
                            className="mt-1 accent-[#2D7B56] w-4 h-4 cursor-pointer"
                          />
                          <span className="text-sm leading-6 text-ink/65">
                            {isEn
                              ? 'Keep me connected with occasional stories and updates from Rooted Together.'
                              : 'Nhận các câu chuyện truyền cảm hứng và báo cáo định kỳ từ Rooted Together.'}
                          </span>
                        </label>

                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="anonymous"
                            checked={isAnonymous}
                            onChange={(e) => setIsAnonymous(e.target.checked)}
                            className="mt-1 accent-[#2D7B56] w-4 h-4 cursor-pointer"
                          />
                          <span className="text-sm leading-6 text-ink/65">
                            {isEn
                              ? 'Make this donation anonymous (hide my name from public donor lists).'
                              : 'Quyên góp ẩn danh (giấu tên trên danh sách công khai).'}
                          </span>
                        </label>
                      </div>

                      {/* Optional Personal Note */}
                      <div>
                        <label className="block text-xs font-semibold mb-1.5 text-ink/80">
                          {isEn ? 'Encouraging note (optional)' : 'Lời nhắn gửi động viên (tùy chọn)'}
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={isEn ? 'Share a message of hope...' : 'Gửi lời chúc yêu thương đến cộng đồng...'}
                          className="w-full rounded-xl border border-ink/15 bg-cream/40 py-2.5 px-3.5 text-sm font-medium text-ink outline-none focus:border-forest resize-none"
                        />
                      </div>
                    </div>

                    {/* Form Action Buttons */}
                    <div className="mt-9 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-ink/10 pt-7">
                      <button
                        id="donor-back-link"
                        type="button"
                        onClick={() => {
                          setStep(2)
                          window.scrollTo({ top: 120, behavior: 'smooth' })
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 px-6 py-3.5 text-sm font-semibold text-ink hover:border-forest hover:text-forest transition cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>{isEn ? 'Back' : 'Quay lại'}</span>
                      </button>

                      <button
                        id="continue-payment-btn"
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-forest px-7 py-3.5 text-white font-semibold shadow-lg shadow-forest/20 hover:bg-ink transition cursor-pointer disabled:opacity-60 text-sm"
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{isEn ? 'Processing...' : 'Đang xử lý...'}</span>
                          </>
                        ) : (
                          <>
                            <span>{isEn ? 'Continue to Payment' : 'Hoàn tất Quyên góp'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right Column: Dynamic Sidebar (Adaptive according to active step) */}
              <aside className="lg:sticky lg:top-8 space-y-5 rise">
                {step === 3 ? (
                  // Sidebar thiết kế đặc trưng cho Step 3 theo mẫu
                  <>
                    <div className="rounded-3xl bg-sage p-7 shadow-sm border border-sage/60">
                      <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
                        {isEn ? 'Your donation' : 'Khoản quyên góp'}
                      </p>
                      <div className="flex items-end justify-between mt-4">
                        <h2 className="font-serif text-4xl font-bold text-ink">${amount}.00</h2>
                        <span className="text-xs text-ink/50 font-medium">
                          {frequency === 'monthly' ? (isEn ? 'Monthly' : 'Hàng tháng') : (isEn ? 'One-time' : 'Một lần')}
                        </span>
                      </div>
                      <div className="h-px bg-ink/10 my-5" />
                      <p className="text-sm font-semibold text-ink">{campaignTitle}</p>
                      <p className="text-sm leading-6 text-ink/60 mt-2">
                        {activeCampaign?.subtitle ||
                          activeCause?.description ||
                          'Your gift helps create safe, joyful spaces to learn in rural communities.'}
                      </p>
                      <button
                        id="edit-donation-link"
                        type="button"
                        onClick={() => {
                          setStep(2)
                          window.scrollTo({ top: 120, behavior: 'smooth' })
                        }}
                        className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold text-forest hover:text-ink transition cursor-pointer"
                      >
                        <span>{isEn ? 'Edit donation' : 'Chỉnh sửa mức quyên góp'}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="rounded-2xl bg-white p-6 border border-ink/10 shadow-sm">
                      <div className="flex items-center gap-3 text-sm font-semibold text-ink">
                        <span className="grid place-items-center w-9 h-9 rounded-full bg-sage text-forest shrink-0">
                          <ShieldCheck className="w-5 h-5" />
                        </span>
                        <span>{isEn ? 'Safe & secure' : 'An toàn & Bảo mật'}</span>
                      </div>
                      <p className="text-xs leading-5 text-ink/55 mt-4">
                        {isEn
                          ? 'Your information is protected with 256-bit SSL encryption. We never sell your personal data.'
                          : 'Thông tin của bạn được bảo vệ bằng mã hóa chuẩn SSL 256-bit. Chúng tôi cam kết bảo mật tuyệt đối.'}
                      </p>
                      <div className="flex items-center gap-4 mt-5 text-ink/40">
                        <span className="flex items-center gap-1.5 text-xs font-medium">
                          <Lock className="w-3.5 h-3.5 text-forest" />
                          <span>SSL secure</span>
                        </span>
                        <span className="flex items-center gap-1.5 text-xs font-medium">
                          <EyeOff className="w-3.5 h-3.5 text-forest" />
                          <span>Privacy assured</span>
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  // Sidebar chuẩn Step 2 với Campaign Card & Dynamic Impact Card
                  <>
                    <div ref={causeSelectorRef} className="relative">
                      <div className="rounded-3xl overflow-hidden bg-white shadow-sm border border-sage/50">
                        <div className="relative h-48 w-full overflow-hidden bg-sage/40">
                          <img
                            src={campaignImage}
                            alt={campaignTitle}
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                            onError={(e) => {
                              e.currentTarget.src = '/classroom-library.jpg'
                            }}
                          />
                          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/50 via-black/20 to-transparent pointer-events-none" />

                          {causes.length > 1 && step === 2 && (
                            <div className="absolute top-3 right-3 z-10">
                              <button
                                type="button"
                                onClick={() => setIsCauseSelectorOpen((prev) => !prev)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 shadow-md text-xs font-semibold tracking-wide transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                                aria-expanded={isCauseSelectorOpen}
                                aria-haspopup="listbox"
                                aria-label={isEn ? 'Switch donation cause' : 'Đổi mục đích quyên góp'}
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5 text-earth" />
                                <span>{isEn ? 'Switch Cause' : 'Đổi mục khác'}</span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 text-white/80 transition-transform duration-200 ${
                                    isCauseSelectorOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="p-7">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-bold uppercase tracking-[.16em] text-forest">
                              {activeCampaign?.category || 'Education'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-ink/50">
                              <MapPin className="w-3.5 h-3.5 text-forest" />
                              {activeCampaign?.location || 'Kenya'}
                            </span>
                          </div>

                          <h2 className="font-serif text-2xl mt-3 text-ink font-bold leading-snug">
                            {campaignTitle}
                          </h2>
                          <p className="text-sm leading-6 text-ink/65 mt-2 line-clamp-3">
                            {activeCampaign?.subtitle ||
                              activeCause?.description ||
                              'Help us build safe, joyful spaces where children can learn, grow, and imagine a brighter future.'}
                          </p>

                          <div className="mt-6 flex justify-between text-sm">
                            <span>
                              <b className="text-ink font-bold">{progressPercent}%</b> {isEn ? 'funded' : 'đã hoàn thành'}
                            </span>
                            <span className="text-ink/50">
                              {formatCurrency(raisedAmount, i18n.language)} {isEn ? 'of' : 'trên'} {formatCurrency(goalAmount, i18n.language)}
                            </span>
                          </div>

                          <div className="h-2 bg-sage rounded-full mt-3 overflow-hidden">
                            <div
                              className="h-full bg-forest rounded-full transition-all duration-700"
                              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Custom dropdown popover menu */}
                      {isCauseSelectorOpen && (
                        <div
                          className="absolute top-14 right-2 sm:right-3 left-2 sm:left-auto sm:w-[360px] bg-white rounded-2xl shadow-2xl border border-sage/80 p-3 z-30 animate-in fade-in zoom-in-95 duration-150 font-sans"
                          role="listbox"
                          aria-label={isEn ? 'Select cause' : 'Chọn danh mục quyên góp'}
                        >
                          <div className="flex items-center justify-between pb-2 mb-2 border-b border-sage/60 px-1">
                            <div>
                              <p className="text-xs font-bold text-forest uppercase tracking-wider">
                                {isEn ? 'Select Campaign' : 'Chọn mục đích quyên góp'}
                              </p>
                              <p className="text-[11px] text-ink/60">
                                {isEn ? `${causes.length} active initiatives` : `${causes.length} chiến dịch đang tiếp nhận`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsCauseSelectorOpen(false)}
                              className="w-6 h-6 rounded-full hover:bg-sage/40 grid place-items-center text-ink/60 hover:text-ink cursor-pointer transition-colors"
                              aria-label="Close"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                            {causes.map((c) => {
                              const isSelected = c.id === selectedCauseId
                              const { icon: CauseIcon, color } = getCauseIconAndColor(c.slug || c.name, c.id)

                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    const newCauseId = c.id
                                    setSelectedCauseId(newCauseId)
                                    const campForCause =
                                      contextCampaigns.find((camp) => CAMPAIGN_ID_TO_CAUSE_ID[camp.id] === newCauseId) ||
                                      INITIAL_CAMPAIGNS.find((camp) => CAMPAIGN_ID_TO_CAUSE_ID[camp.id] === newCauseId)
                                    if (campForCause) {
                                      setSelectedCampaignId(campForCause.id)
                                    }
                                    setIsCauseSelectorOpen(false)
                                  }}
                                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer group ${
                                    isSelected
                                      ? 'bg-forest/10 border border-forest/30 shadow-xs'
                                      : 'hover:bg-sage/30 border border-transparent'
                                  }`}
                                  role="option"
                                  aria-selected={isSelected}
                                >
                                  <div
                                    className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 transition-transform group-hover:scale-105 ${color}`}
                                  >
                                    <CauseIcon className="w-4 h-4" />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <p
                                      className={`text-xs font-bold leading-snug line-clamp-1 ${
                                        isSelected ? 'text-forest' : 'text-ink group-hover:text-forest'
                                      }`}
                                    >
                                      {c.name}
                                    </p>
                                    <p className="text-[11px] text-ink/60 line-clamp-1 mt-0.5">
                                      {c.description || (isEn ? 'Support this humanitarian cause' : 'Đồng hành cùng chiến dịch này')}
                                    </p>
                                  </div>

                                  {isSelected && (
                                    <div className="w-5 h-5 rounded-full bg-forest text-white grid place-items-center shrink-0 self-center">
                                      <Check className="w-3 h-3" />
                                    </div>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="rounded-3xl bg-sage p-7 border border-sage/60 shadow-sm">
                      <div className="flex items-start gap-4">
                        <span className="w-11 h-11 shrink-0 rounded-full bg-earth text-white grid place-items-center shadow-sm">
                          <Sparkles className="w-5 h-5" />
                        </span>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[.16em] text-forest">
                            {isEn ? 'Your impact' : 'Tác động của bạn'}
                          </p>
                          <p id="impact-message" className="font-serif text-xl leading-7 mt-2 text-ink font-semibold">
                            {getImpactMessage(amount, isEn)}
                          </p>
                          <p className="text-sm text-ink/65 mt-2">
                            {isEn
                              ? 'Every amount creates a meaningful step toward a stronger community.'
                              : 'Mỗi đóng góp đều tạo ra bước tiến có ý nghĩa cho tương lai cộng đồng.'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1">
                      <Link
                        id="back-campaign-link"
                        to={ROUTES.CAMPAIGNS}
                        className="inline-flex items-center gap-2 text-forest font-semibold text-sm hover:text-ink transition group"
                      >
                        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                        <span>{isEn ? 'Back to campaign details' : 'Quay lại danh sách chiến dịch'}</span>
                      </Link>
                    </div>
                  </>
                )}
              </aside>
            </div>
          </section>
        </main>
      )}

      {/* Story Detail Modal */}
      <StoryDetailModal
        campaign={activeStoryModalCampaign}
        isOpen={Boolean(activeStoryModalCampaign)}
        onClose={() => setActiveStoryModalCampaign(null)}
        onDonate={(c) => {
          setActiveStoryModalCampaign(null)
          setSelectedCampaignId(c.id)
          const causeIdNum = CAMPAIGN_ID_TO_CAUSE_ID[c.id] || 1
          setSelectedCauseId(causeIdNum)
          setStep(2)
        }}
      />

      {/* Rooted Together Dark Footer */}
      <FooterSection
        newsletterEmail={newsletterEmail}
        onNewsletterEmailChange={setNewsletterEmail}
        onNewsletterSubmit={handleNewsletterSubmit}
      />
    </div>
  )
}
export default DonatePage
