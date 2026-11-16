import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { X, MapPin, Heart, ShieldCheck, Calendar, Share2, Check, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Campaign, Donation } from '@/types/charity'
import { calculateProgress, formatCurrency } from '@/utils/charityCalculations'

interface StoryDetailModalProps {
  campaign: Campaign | null
  isOpen?: boolean
  onClose: () => void
  onDonate: (campaign: Campaign) => void
  recentDonations?: Donation[]
}

export const StoryDetailModal: React.FC<StoryDetailModalProps> = ({
  campaign,
  isOpen = true,
  onClose,
  onDonate,
  recentDonations = [],
}) => {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  if (!isOpen || !campaign) return null

  const progress = calculateProgress(campaign.raisedAmount, campaign.goalAmount)
  const campaignDonations = recentDonations.filter((d) => d.campaignId === campaign.id)

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const images = campaign.galleryImages?.length > 0 ? campaign.galleryImages : [campaign.coverImage]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-4xl bg-[#F5FBF3] dark:bg-[#171D18] rounded-3xl shadow-2xl border border-[#DEC0B7] dark:border-[#2C362F] overflow-hidden my-4 sm:my-8 max-h-[92vh] flex flex-col text-[#171D18] dark:text-[#ECF2EA] font-inter">
        {/* Top Header Bar */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#DEC0B7] dark:border-[#2C362F] flex items-center justify-between bg-[#EFF5ED] dark:bg-[#1A221C] sticky top-0 z-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#3A674F] dark:text-[#BCEECF]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#BCEECF] text-[#224F39] text-[11px] font-bold uppercase tracking-wider">
              {campaign.category}
            </span>
            <span aria-hidden="true" className="text-[#8A726A]">·</span>
            <span className="flex items-center gap-1 text-[#57423B] dark:text-[#A1B0A4]">
              <MapPin className="w-3.5 h-3.5 text-[#3A674F]" />
              {campaign.location}, {campaign.country}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/campaigns/${campaign.slug || campaign.id}`}
              onClick={onClose}
              className="p-2 text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4] dark:hover:text-[#ECF2EA] hover:bg-white/80 dark:hover:bg-[#202821] rounded-xl transition-colors cursor-pointer"
              title={isVi ? 'Mở trang chiến dịch chi tiết' : 'Open full campaign page'}
              aria-label="Open full campaign page"
            >
              <ArrowUpRight className="w-4 h-4 text-[#3A674F]" />
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className="p-2 text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4] dark:hover:text-[#ECF2EA] hover:bg-white/80 dark:hover:bg-[#202821] rounded-xl transition-colors cursor-pointer"
              title={isVi ? 'Chia sẻ liên kết' : 'Share cause'}
              aria-label="Share cause link"
            >
              {copied ? <Check className="w-4 h-4 text-[#3A674F]" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4] dark:hover:text-[#ECF2EA] hover:bg-white/80 dark:hover:bg-[#202821] rounded-xl transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="overflow-y-auto p-5 sm:p-8 space-y-6 sm:space-y-8 flex-1">
          {/* Main Title & Subtitle */}
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9F3C16] dark:text-[#FFB59C] uppercase tracking-widest mb-2">
              <span className="w-2 h-2 rounded-full bg-[#9F3C16]" />
              <span>{isVi ? 'Hồ Sơ Chiến Dịch Thực Địa' : 'Verified Field Dossier'}</span>
            </div>
            <h2 id="campaign-detail-title" className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA] leading-tight">
              {campaign.title}
            </h2>
            <p className="text-sm sm:text-base text-[#57423B] dark:text-[#A1B0A4] mt-2 font-normal leading-relaxed">
              {campaign.subtitle}
            </p>
          </div>

          {/* Image Gallery */}
          <div className="space-y-3">
            <div className="relative aspect-16/9 rounded-2xl overflow-hidden bg-[#EFF5ED] dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] shadow-sm">
              <img
                src={images[activeImageIndex] || campaign.coverImage}
                alt={campaign.title}
                className="w-full h-full object-cover transition-opacity duration-300"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement
                  if (!target.src.includes('classroom-library.jpg')) {
                    target.src = '/classroom-library.jpg'
                  }
                }}
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
                {images.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative w-20 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                      activeImageIndex === idx
                        ? 'border-[#9F3C16] ring-2 ring-[#9F3C16]/30'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Gallery view ${idx + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement
                        if (!target.src.includes('classroom-library.jpg')) {
                          target.src = '/classroom-library.jpg'
                        }
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Verified Organizer Card */}
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#EFF5ED] dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F]">
            <img
              src={campaign.organizer.avatar}
              alt={campaign.organizer.name}
              className="w-12 h-12 rounded-xl object-cover border-2 border-[#3A674F]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-serif text-sm font-bold text-[#171D18] dark:text-[#ECF2EA] truncate">
                  {campaign.organizer.name}
                </span>
                {campaign.organizer.verified && (
                  <span title="Verified Project Director" className="inline-flex">
                    <ShieldCheck className="w-4 h-4 text-[#3A674F] shrink-0" />
                  </span>
                )}
              </div>
              <span className="text-xs text-[#57423B] dark:text-[#A1B0A4] font-medium block truncate">
                {campaign.organizer.role}
              </span>
            </div>
            <div className="text-right text-xs shrink-0 hidden sm:block">
              <span className="block font-bold text-[#3A674F] dark:text-[#BCEECF]">100% {isVi ? 'Thẩm Định' : 'Verified'}</span>
              <span className="text-[#57423B] dark:text-[#A1B0A4] text-[11px]">{isVi ? 'Kiểm toán & định danh' : 'Identity Checked'}</span>
            </div>
          </div>

          {/* Verified Field Narrative Story */}
          <div className="space-y-3.5 text-sm sm:text-base text-[#171D18] dark:text-[#ECF2EA] leading-relaxed">
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#9F3C16]" />
              <span>{isVi ? 'Bối Cảnh & Câu Chuyện Thực Địa' : 'Field Narrative & Background'}</span>
            </h3>
            {campaign.story.split('\n\n').map((paragraph, i) => (
              <p key={i} className="text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">{paragraph}</p>
            ))}
          </div>

          {/* Impact Metrics Grid */}
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] mb-3 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#3A674F]" />
              <span>{isVi ? 'Chỉ Số Tác Động Dự Kiến' : 'Projected Field Deliverables'}</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {campaign.impactMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="p-3.5 rounded-2xl bg-[#EFF5ED] dark:bg-[#1A221C] border border-[#DEC0B7] dark:border-[#2C362F] text-center"
                >
                  <div className="font-serif text-xl font-bold text-[#9F3C16] dark:text-[#FFB59C]">
                    {metric.value}
                  </div>
                  <div className="text-xs font-medium text-[#57423B] dark:text-[#A1B0A4] mt-1">
                    {metric.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Direct Field Updates Log */}
          {campaign.updates?.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-serif text-base sm:text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#3A674F]" />
                <span>
                  {isVi
                    ? `Nhật Ký Cập Nhật Thực Địa (${campaign.updates.length})`
                    : `Direct Field Updates (${campaign.updates.length})`}
                </span>
              </h3>
              <div className="space-y-3">
                {campaign.updates.map((update) => (
                  <div
                    key={update.id}
                    className="p-4 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between text-xs text-[#57423B] dark:text-[#A1B0A4]">
                      <span className="font-semibold text-[#3A674F] dark:text-[#BCEECF]">
                        {update.author} · {update.authorRole}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#3A674F]" />
                        {new Date(update.date).toLocaleDateString(isVi ? 'vi-VN' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h4 className="font-serif text-sm font-bold text-[#171D18] dark:text-[#ECF2EA]">
                      {update.title}
                    </h4>
                    <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                      {update.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Donors Stream */}
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] mb-3 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#9F3C16]" />
              <span>
                {isVi
                  ? `Nhà Hảo Tâm Gần Đây (${campaign.donorsCount})`
                  : `Recent Donors (${campaign.donorsCount})`}
              </span>
            </h3>
            {campaignDonations.length > 0 ? (
              <div className="divide-y divide-[#DEC0B7] dark:divide-[#2C362F] border rounded-2xl border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] overflow-hidden">
                {campaignDonations.slice(0, 5).map((don) => (
                  <div key={don.id} className="p-3.5 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-[#171D18] dark:text-[#ECF2EA] flex items-center gap-2">
                        <span>{don.donorName}</span>
                        {don.frequency === 'monthly' && (
                          <span className="text-[10px] font-bold text-[#224F39] bg-[#BCEECF] px-2 py-0.5 rounded-full">
                            {isVi ? 'Định kỳ hàng tháng' : 'Monthly Partner'}
                          </span>
                        )}
                      </div>
                      {don.comment && (
                        <p className="text-[#57423B] dark:text-[#A1B0A4] mt-1 italic font-normal">
                          &ldquo;{don.comment}&rdquo;
                        </p>
                      )}
                    </div>
                    <span className="font-bold text-[#9F3C16] dark:text-[#FFB59C] text-sm whitespace-nowrap font-serif">
                      {formatCurrency(don.amount, isVi ? 'vi' : 'en')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-dashed border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED]/50 dark:bg-[#1A221C]/50 text-center">
                <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] italic">
                  {isVi
                    ? 'Hãy là một trong những nhà hảo tâm đầu tiên tiếp sức cho chiến dịch này!'
                    : 'Be among the first supporters to back this cause today!'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="p-4 sm:p-5 border-t border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-auto">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-xl sm:text-2xl font-bold text-[#9F3C16] dark:text-[#FFB59C]">
                {formatCurrency(campaign.raisedAmount, isVi ? 'vi' : 'en')}
              </span>
              <span className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                {isVi ? 'đã quyên góp trên mục tiêu' : 'raised of'}{' '}
                {formatCurrency(campaign.goalAmount, isVi ? 'vi' : 'en')} ({progress}%)
              </span>
            </div>
            <div className="w-full sm:w-64 h-2 bg-[#DEC0B7]/40 dark:bg-[#2C362F] rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-[#3A674F] dark:bg-[#BCEECF] rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
                role="progressbar"
                aria-label={campaign.title}
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuetext={`${formatCurrency(campaign.raisedAmount, isVi ? 'vi' : 'en')} ${isVi ? 'trên' : 'of'} ${formatCurrency(campaign.goalAmount, isVi ? 'vi' : 'en')} (${progress}%)`}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-1/2 sm:w-auto px-5 py-2.5 text-xs font-semibold text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4] dark:hover:text-[#ECF2EA] bg-white dark:bg-[#202821] border border-[#DEC0B7] dark:border-[#2C362F] rounded-xl transition-colors cursor-pointer uppercase tracking-wider"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                onDonate(campaign)
              }}
              className="min-h-[44px] w-1/2 sm:w-auto px-6 py-2.5 text-xs font-bold text-white bg-[#9F3C16] hover:bg-[#BF542C] rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
            >
              <Heart className="w-4 h-4 fill-white" aria-hidden="true" />
              <span>{isVi ? 'Quyên Góp Cho Chiến Dịch' : 'Donate to this Cause'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
