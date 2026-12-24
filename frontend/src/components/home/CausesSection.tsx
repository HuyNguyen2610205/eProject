import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/context/useAuth'
import { ErrorState } from '@/components/common/ErrorState'
import { ROUTES } from '@/routes/route-paths'
import { useDonationModal } from '@/context/DonationModalContext'
import { CampaignCard, StoryDetailModal } from '@/components/causes'
import { Campaign } from '@/types/charity'
import {
  ArrowUpRight,
  Loader2,
} from 'lucide-react'

interface CausesSectionProps {
  isError?: boolean
  onRetry?: () => void
  isLoading?: boolean
}

export function CausesSection({ isLoading = false, isError, onRetry }: CausesSectionProps) {
  const { t, i18n } = useTranslation('home')
  const isVi = i18n.language?.startsWith('vi')
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { campaigns } = useDonationModal()
  const [selectedCampaignForStory, setSelectedCampaignForStory] = useState<Campaign | null>(null)

  const handleOpenStory = (campaign: Campaign) => {
    setSelectedCampaignForStory(campaign)
  }

  const handleDonateToCampaign = (campaign: Campaign) => {
    if (!isAuthenticated) {
      toast.info(isVi ? 'Vui lòng đăng nhập hoặc tạo tài khoản để ủng hộ chiến dịch.' : 'Please sign in or create an account to donate.')
      navigate(ROUTES.LOGIN, {
        state: {
          from: {
            pathname: ROUTES.DONATE,
            search: `?causeId=${campaign.id}`,
          },
        },
      })
      return
    }
    navigate(`${ROUTES.DONATE}?causeId=${campaign.id}`)
  }

  return (
    <section id="campaigns" className="bg-white dark:bg-[#121713] py-24 font-sans border-y border-sage/60 dark:border-white/10">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-12">
          <div>
            <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
              {t('causes.eyebrow', { defaultValue: 'Where your support goes' })}
            </p>
            <h2 className="serif text-4xl mt-3 text-ink dark:text-cream">
              {t('causes.sectionTitle', { defaultValue: 'Make an impact today' })}
            </h2>
          </div>

          <Link
            id="campaigns-view-link"
            to={ROUTES.CAMPAIGNS}
            className="hidden sm:flex items-center gap-2 text-forest dark:text-leaf font-semibold text-sm hover:underline"
          >
            <span>{t('causes.viewAllCampaigns', { defaultValue: 'View all campaigns' })}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Content */}
        {isError ? (
          <ErrorState message={isVi ? 'Không thể tải chiến dịch.' : 'Unable to load campaigns.'} onRetry={onRetry} />
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-forest" />
            <p className="text-xs text-ink/60 dark:text-cream/60">{t('causes.loading', { defaultValue: 'Loading active campaigns...' })}</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {campaigns.filter(c => c.status === 'active').slice(0, 3).map((camp) => (
              <CampaignCard
                key={camp.id}
                campaign={camp}
                onOpenStory={handleOpenStory}
                onDonateToCampaign={handleDonateToCampaign}
              />
            ))}
          </div>
        )}

        {/* Mobile View all link */}
        <div className="mt-8 text-center sm:hidden">
          <Link
            to={ROUTES.CAMPAIGNS}
            className="inline-flex items-center gap-2 text-forest font-semibold text-sm"
          >
            <span>{t('causes.viewAllCampaigns', { defaultValue: 'View all campaigns' })}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Story Detail Modal */}
      {selectedCampaignForStory && (
        <StoryDetailModal
          isOpen={Boolean(selectedCampaignForStory)}
          onClose={() => setSelectedCampaignForStory(null)}
          campaign={selectedCampaignForStory}
          onDonate={(c) => {
            setSelectedCampaignForStory(null)
            handleDonateToCampaign(c)
          }}
        />
      )}
    </section>
  )
}
