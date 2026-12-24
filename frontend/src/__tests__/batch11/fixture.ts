import type { Campaign } from '@/types/charity'

export function campaign(fields: Partial<Campaign> = {}): Campaign {
  return {
    id: '71', slug: 'school', title: 'Lớp học', subtitle: 'Sách mới', story: 'A small library',
    category: 'Education', location: 'Huế', country: 'Vietnam', countryCode: 'VN',
    raisedAmount: 30, goalAmount: 90, donorsCount: 4, daysLeft: 12,
    coverImage: '/school.jpg', galleryImages: [], impactMetrics: [], updates: [],
    organizer: { name: 'Team', role: 'NGO', avatar: '', verified: true },
    status: 'active', urgency: 'normal', featured: false, ...fields,
  }
}
