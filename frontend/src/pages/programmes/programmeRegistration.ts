import type { Programme } from '@/types/content'

export function isProgrammeRegistrationClosed({ status, endDate }: Pick<Programme, 'status' | 'endDate'>) {
  const normalized = status.toLowerCase()
  if (normalized === 'completed' || normalized === 'cancelled' || normalized === 'archived') {
    return true
  }
  if (!endDate) return false

  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  return new Date(endDate).getTime() < today.getTime()
}
