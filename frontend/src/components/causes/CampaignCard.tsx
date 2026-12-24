import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, AlertTriangle, CheckCircle2, MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Campaign } from '@/types/charity'
import { calculateProgress, formatCurrency } from '@/utils/charityCalculations'

interface CampaignCardProps {
  campaign: Campaign
  onOpenStory?: (campaign: Campaign) => void
  onDonateToCampaign: (campaign: Campaign) => void
}

export const CampaignCard: React.FC<CampaignCardProps> = ({
  campaign,
  onOpenStory: _onOpenStory,
  onDonateToCampaign,
}) => {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')

  const progress = calculateProgress(campaign.raisedAmount, campaign.goalAmount)
  const isGoalReached = campaign.goalAmount > 0 && campaign.raisedAmount >= campaign.goalAmount

  return (
    <article className="group rounded-3xl overflow-hidden bg-white dark:bg-[#1A231E] border border-sage/80 dark:border-white/10 hover:shadow-card hover:border-forest/50 transition-all duration-300 flex flex-col h-full font-sans">
      {/* Cover Image */}
      <div className="h-56 overflow-hidden relative">
        <img
          src={campaign.coverImage}
          alt={campaign.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onError={(e) => {
            const target = e.currentTarget as HTMLImageElement
            if (!target.src.includes('classroom-library.jpg')) {
              target.src = '/classroom-library.jpg'
            }
          }}
        />

        {/* Urgency Badge */}
        {campaign.urgency === 'critical' && (
          <div className="absolute top-3.5 left-3.5 bg-rose-600 text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1 uppercase tracking-wider">
            <AlertTriangle className="w-3 h-3" />
            <span>{isVi ? 'Khẩn cấp' : 'Critical'}</span>
          </div>
        )}
        {campaign.urgency === 'urgent' && (
          <div className="absolute top-3.5 left-3.5 bg-earth text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md uppercase tracking-wider">
            <span>{isVi ? 'Ưu tiên' : 'Urgent'}</span>
          </div>
        )}

        {isGoalReached && (
          <div className="absolute top-3.5 right-3.5 bg-forest text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1 uppercase tracking-wider">
            <CheckCircle2 className="w-3 h-3" />
            <span>{isVi ? 'Đạt mục tiêu' : 'Funded'}</span>
          </div>
        )}

        {/* Location Badge */}
        {campaign.location && (
          <div className="absolute bottom-3 right-3 bg-ink/75 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-full flex items-center gap-1">
            <MapPin className="w-3 h-3 text-earth-light" />
            <span className="truncate max-w-[180px]">{campaign.location}</span>
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-6 flex-1 flex flex-col justify-between">
        <div>
          <span className="text-xs font-bold text-forest uppercase tracking-wider">
            {campaign.category}
          </span>

          <h3 className="font-serif text-xl font-bold mt-2 text-ink dark:text-cream leading-snug group-hover:text-forest transition-colors">
            <Link
              to={`/campaigns/${campaign.slug || campaign.id}`}
              className="text-left cursor-pointer hover:underline focus:outline-none"
            >
              {campaign.title}
            </Link>
          </h3>

          <p className="text-xs sm:text-sm text-ink/65 dark:text-cream/70 mt-2 line-clamp-2 leading-relaxed font-normal">
            {campaign.subtitle || campaign.story}
          </p>
        </div>

        {/* Financial Progress & Actions */}
        <div className="mt-6 pt-4 border-t border-sage/60 dark:border-white/10">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-forest font-bold text-sm">
              {progress}% <span className="text-ink/60 dark:text-cream/60 font-normal text-xs">{isVi ? 'đạt mục tiêu' : 'funded'}</span>
            </span>
            <span className="text-ink/60 dark:text-cream/60 text-xs">
              {formatCurrency(campaign.raisedAmount, isVi ? 'vi' : 'en')} / {formatCurrency(campaign.goalAmount, isVi ? 'vi' : 'en')}
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-2 bg-sage dark:bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-forest rounded-full transition-all duration-700"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>

          {/* Actions */}
          <div className="mt-5 flex items-center justify-between">
            <Link
              to={`/campaigns/${campaign.slug || campaign.id}`}
              className="inline-flex items-center gap-1.5 text-forest dark:text-leaf font-semibold text-xs hover:underline"
            >
              <span>{isVi ? 'Chi tiết' : 'Details'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              disabled={campaign.status !== 'active'}
              onClick={() => onDonateToCampaign(campaign)}
              className="rounded-full bg-forest text-white px-5 py-2 text-xs font-semibold hover:bg-ink transition shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {campaign.status === 'active'
                ? (isVi ? 'Ủng hộ ngay' : 'Donate Now')
                : campaign.status === 'upcoming'
                  ? (isVi ? 'Chưa bắt đầu' : 'Not started')
                  : campaign.status === 'paused'
                    ? (isVi ? 'Tạm dừng' : 'Paused')
                    : (isVi ? 'Đã kết thúc' : 'Completed')}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
