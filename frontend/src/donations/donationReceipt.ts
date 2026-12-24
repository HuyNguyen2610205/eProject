import type { DonationResponse } from '@/types/donation'

export function hasReceipt(donation: DonationResponse) {
  return ['successful', 'completed'].includes(donation.status.toLowerCase())
}
