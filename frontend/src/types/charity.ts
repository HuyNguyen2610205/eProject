export type CampaignCategory =
  | 'Clean Water'
  | 'Healthcare'
  | 'Child Nutrition'
  | 'Education'
  | 'Crisis Relief'
  | 'Climate & Agriculture'
  | 'Nourishment'
  | 'Opportunity'

export interface ImpactMetric {
  label: string
  value: string
  iconName: string
}

export interface CampaignUpdate {
  id: string
  date: string
  title: string
  content: string
  author: string
  authorRole: string
}

export interface Campaign {
  id: string
  causeId?: number
  createdAt?: string
  slug?: string
  title: string
  subtitle: string
  category: CampaignCategory
  story: string
  location: string
  country: string
  countryCode: string
  goalAmount: number
  raisedAmount: number
  donorsCount: number
  daysLeft: number
  startDate?: string | null
  endDate?: string | null
  coverImage: string
  galleryImages: string[]
  organizer: {
    name: string
    role: string
    avatar: string
    verified: boolean
  }
  impactMetrics: ImpactMetric[]
  updates: CampaignUpdate[]
  status: 'active' | 'paused' | 'completed' | 'upcoming'
  featured: boolean
  urgency: 'normal' | 'urgent' | 'critical'
}

export interface Donation {
  id: string
  campaignId: string
  campaignTitle: string
  donorName: string
  donorEmail: string
  donorPhone?: string
  amount: number
  tipAmount: number
  totalAmount: number
  date: string
  frequency: 'once' | 'monthly' | 'monthly_pledge'
  paymentMethod: 'card' | 'MockCard' | 'apple_pay' | 'bank' | 'paypal' | 'bank_transfer'
  isAnonymous: boolean
  comment?: string
  status: 'completed' | 'failed' | 'recurring' | 'refunded'
  receiptNumber: string
  cardLastFour?: string
}

export interface Partner {
  id: string
  name: string
  role: string
  logo: string
  rating?: string
  description: string
}

export interface DashboardStats {
  totalRaised: number
  totalDonors: number
  averageDonation: number
  activeCampaignsCount: number
  monthlyGrowthRate: number
  programAllocationRate: number
}

export interface FinancialAllocation {
  id: string
  category: string
  percentage: number
  amount: number
  description: string
  color: string
}
