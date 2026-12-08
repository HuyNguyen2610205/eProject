import { Campaign, CampaignCategory } from '@/types/charity'
import { Cause } from '@/types/donation'

const DEFAULT_COVER_IMAGE =
  'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80'

function inferCategory(slugOrName: string): CampaignCategory {
  const s = slugOrName.toLowerCase()
  if (s.includes('water') || s.includes('nước')) return 'Clean Water'
  if (s.includes('health') || s.includes('clinic') || s.includes('y tế') || s.includes('mổ tim')) return 'Healthcare'
  if (s.includes('food') || s.includes('nutrition') || s.includes('bữa ăn') || s.includes('dinh dưỡng')) return 'Child Nutrition'
  if (s.includes('forest') || s.includes('agro') || s.includes('environment') || s.includes('rừng')) return 'Climate & Agriculture'
  if (s.includes('root') || s.includes('livelihood') || s.includes('sinh kế')) return 'Opportunity'
  return 'Education'
}

export function isCampaignBeforeStart(startDate?: string | null): boolean {
  if (!startDate) return false
  const start = new Date(startDate)
  if (Number.isNaN(start.getTime())) return false
  const todayUtc = new Date()
  todayUtc.setUTCHours(0, 0, 0, 0)
  const startUtc = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()))
  return todayUtc < startUtc
}

export function isCampaignExpired(endDate?: string | null): boolean {
  if (!endDate) return false
  const end = new Date(endDate)
  if (Number.isNaN(end.getTime())) return false
  const todayUtc = new Date()
  todayUtc.setUTCHours(0, 0, 0, 0)
  const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()))
  return todayUtc > endUtc
}

export function calculateDaysLeft(endDate?: string | null): number {
  if (!endDate) return 0
  const end = new Date(endDate)
  if (Number.isNaN(end.getTime())) return 0
  const now = new Date()
  const diffMs = end.getTime() - now.getTime()
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
}

export function mapCauseToCampaignViewModel(cause: Cause): Campaign {
  const goal = Number(cause.fundingGoal) > 0 ? Number(cause.fundingGoal) : 0
  const raised = Number(cause.totalRaised) || 0
  const donors = Number(cause.totalDonationsCount) || 0
  const cover = cause.imageUrl || DEFAULT_COVER_IMAGE
  const expired = isCampaignExpired(cause.endDate)
  const beforeStart = isCampaignBeforeStart(cause.startDate)

  return {
    id: String(cause.id),
    causeId: cause.id,
    slug: cause.slug,
    title: cause.name,
    subtitle: cause.description ?? '',
    category: inferCategory(`${cause.slug} ${cause.name}`),
    story: cause.description ?? '',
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
    status: expired
      ? 'completed'
      : beforeStart
      ? ('upcoming' as Campaign['status'])
      : cause.isActive && !cause.isArchived
      ? 'active'
      : 'paused',
    featured: cause.displayOrder <= 2,
    urgency: expired ? 'normal' : raised < goal * 0.35 ? 'urgent' : 'normal',
  }
}
