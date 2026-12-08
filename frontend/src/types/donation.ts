export interface Cause {
  id: number
  name: string
  slug: string
  description?: string | null
  iconUrl?: string | null
  imageUrl?: string | null
  isActive: boolean
  isArchived?: boolean
  fundingGoal?: number
  startDate?: string | null
  endDate?: string | null
  approvalStatus?: string
  creatorUserId?: string | null
  displayOrder: number
  totalRaised: number
  totalDonationsCount: number
  createdAt: string
  updatedAt?: string | null
}

export interface DonateRequest {
  causeId: number
  donorName: string
  donorEmail: string
  donorPhone?: string
  amount: number
  coverProcessingFee?: boolean
  isAnonymous?: boolean
  frequency?: 'OneTime' | 'MonthlyPledge'
  paymentMethod?: 'MockCard'
  notes?: string
  idempotencyKey?: string
  cardHolderName: string
  cardNumber: string
  expiryDate: string
  cvv: string
  simulateFailure?: boolean
}

export interface DonationResponse {
  id: string
  transactionCode: string
  causeId: number
  causeName: string
  causeSlug: string
  userId?: string | null
  donorName: string
  donorEmail: string
  donorPhone?: string | null
  amount: number
  donationAmount?: number
  processingFee?: number
  totalCharged?: number
  isAnonymous?: boolean
  frequency?: string
  paymentMethod: string
  cardLastFour?: string | null
  status: string
  notes?: string | null
  createdAt: string
  completedAt?: string | null
  failedAt?: string | null
}

export interface DonorDirectoryParams {
  page: number
  pageSize?: number
  search?: string
  tier?: string
  days?: number
}

export interface DonorSummary {
  id: string
  name: string
  email: string
  isAnonymous: boolean
  totalDonated: number
  giftCount: number
  averageGift: number
  lastGiftAmount: number
  lastGiftAt: string
  frequency: 'OneTime' | 'MonthlyPledge' | 'Mixed'
  tier: 'Gold' | 'Silver' | 'Bronze' | 'Supporter'
}

export interface DonorGift {
  id: string
  transactionCode: string
  causeName: string
  amount: number
  createdAt: string
  frequency: 'OneTime' | 'MonthlyPledge'
}

export interface TrackingTokenRotateResponse {
  transactionCode: string
  requestAccepted: boolean
  trackingLinkRequested: boolean
}

export interface PublicDonationTrackResponse {
  transactionCode: string
  causeName: string
  causeSlug: string
  donorDisplayName?: string
  amount: number
  donationAmount?: number
  processingFee?: number
  totalCharged?: number
  isAnonymous?: boolean
  frequency?: string
  status: string
  createdAt: string
  completedAt?: string | null
  failedAt?: string | null
}
