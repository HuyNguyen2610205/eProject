import { campaignCopy } from './campaignCopy'
import { Campaign, CampaignCategory } from '@/types/charity'
import { Cause } from '@/types/donation'

const DEFAULT_COVER_IMAGE =
  'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80'

export function inferCategory(slugOrName: string): CampaignCategory {
  const s = slugOrName.toLowerCase()
  if (s.includes('water') || s.includes('nước')) return 'Clean Water'
  if (s.includes('health') || s.includes('clinic') || s.includes('y tế') || s.includes('mổ tim')) return 'Healthcare'
  if (s.includes('food') || s.includes('nutrition') || s.includes('bữa ăn') || s.includes('dinh dưỡng')) return 'Child Nutrition'
  if (s.includes('forest') || s.includes('agro') || s.includes('environment') || s.includes('rừng')) return 'Climate & Agriculture'
  if (s.includes('root') || s.includes('livelihood') || s.includes('sinh kế')) return 'Opportunity'
  return 'Education'
}

function publicCategory(cause: Cause): CampaignCategory {
  switch (cause.category) {
    case 'Nourishment': return 'Child Nutrition'
    case 'Environment': return 'Climate & Agriculture'
    case 'Education':
    case 'Opportunity':
    case 'Clean Water':
    case 'Healthcare':
    case 'Child Nutrition':
    case 'Climate & Agriculture':
      return cause.category
    default: return inferCategory(`${cause.slug} ${cause.name}`)
  }
}

function campaignDay(value?: string | null): number {
  // The API compares the stored calendar date, including when SQL omits a timezone suffix.
  return value ? Date.parse(value.slice(0, 10) + 'T00:00:00Z') : Number.NaN
}

export function isCampaignBeforeStart(startDate?: string | null, now = new Date()): boolean {
  return campaignDay(now.toISOString()) < campaignDay(startDate)
}

export function isCampaignExpired(endDate?: string | null, now = new Date()): boolean {
  return campaignDay(now.toISOString()) > campaignDay(endDate)
}

export function calculateDaysLeft(endDate?: string | null): number {
  if (!endDate) return 0
  const end = new Date(endDate)
  if (Number.isNaN(end.getTime())) return 0
  const now = new Date()
  const diffMs = end.getTime() - now.getTime()
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
}

export function mapCauseToCampaignViewModel(cause: Cause, language = ''): Campaign {
  const copy = campaignCopy(cause.slug, cause.description ?? '', cause.shortDescription ?? '', language)
  const goal = Number(cause.fundingGoal) > 0 ? Number(cause.fundingGoal) : 0
  const raised = Number(cause.totalRaised) || 0
  const donors = Number(cause.distinctDonors) || 0
  const cover = cause.imageUrl || DEFAULT_COVER_IMAGE
  const expired = isCampaignExpired(cause.endDate)
  const beforeStart = isCampaignBeforeStart(cause.startDate)

  return {
    id: String(cause.id),
    causeId: cause.id,
    createdAt: cause.createdAt,
    slug: cause.slug,
    title: cause.name,
    subtitle: copy?.subtitle ?? cause.shortDescription ?? cause.description ?? '',
    category: publicCategory(cause),
    story: copy?.story || cause.description || cause.shortDescription || '',
    location: 'Global',
    country: 'Global',
    countryCode: 'GL',
    goalAmount: goal,
    raisedAmount: raised,
    donorsCount: donors,
    daysLeft: calculateDaysLeft(cause.endDate),
    startDate: cause.startDate ?? null,
    endDate: cause.endDate ?? null,
    coverImage: cover,
    galleryImages: [cover],
    organizer: {
      name: 'Rooted Together',
      role: cause.approvalStatus === 'Approved' ? 'Verified Campaign' : 'Pending Verification',
      avatar: '/images/logo.png',
      verified: cause.approvalStatus === 'Approved',
    },
    impactMetrics: [],
    updates: [],
    status: cause.status === 'PAUSED'
      ? 'paused'
      : cause.status === 'COMPLETED' || expired
      ? 'completed'
      : beforeStart && (cause.status ? cause.status === 'ACTIVE' : cause.isActive)
      ? 'upcoming'
      : (cause.status ? cause.status === 'ACTIVE' : cause.isActive && !cause.isArchived)
      ? 'active'
      : 'paused',
    featured: cause.displayOrder <= 2,
    urgency: expired ? 'normal' : raised < goal * 0.35 ? 'urgent' : 'normal',
  }
}
