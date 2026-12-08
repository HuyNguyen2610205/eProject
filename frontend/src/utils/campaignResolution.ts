import type { Cause } from '@/types/donation'
import type { Campaign } from '@/types/charity'

export type CauseResolutionError =
  | 'not_found'
  | 'archived'
  | 'inactive'
  | 'unapproved'
  | 'upcoming'
  | 'expired'

export interface CauseResolutionResult {
  cause: Cause | null
  error: CauseResolutionError | null
}

/**
 * Checks whether a Cause is currently eligible to receive donations.
 */
export function getCauseDonationEligibilityError(
  cause: Cause,
  now: Date = new Date()
): Exclude<CauseResolutionError, 'not_found'> | null {
  if (cause.isArchived) return 'archived'
  if (!cause.isActive) return 'inactive'
  if (cause.approvalStatus && cause.approvalStatus !== 'Approved') return 'unapproved'

  if (cause.startDate) {
    const start = new Date(cause.startDate)
    if (!Number.isNaN(start.getTime()) && start > now) {
      return 'upcoming'
    }
  }

  if (cause.endDate) {
    const end = new Date(cause.endDate)
    if (!Number.isNaN(end.getTime()) && end < now) {
      return 'expired'
    }
  }

  return null
}

/**
 * Strictly resolves a Cause from a URL query parameter (id or slug).
 * Never falls back to another Cause when a query parameter is provided and invalid.
 */
export function resolveCauseFromQuery(
  causes: Cause[],
  queryIdOrSlug?: string | null,
  now: Date = new Date()
): CauseResolutionResult {
  const trimmed = queryIdOrSlug?.trim()
  if (!trimmed) {
    return { cause: causes[0] ?? null, error: null }
  }

  const normalized = trimmed.toLowerCase()
  const matched = causes.find(
    (c) => String(c.id) === trimmed || (c.slug && c.slug.toLowerCase() === normalized)
  )

  if (!matched) {
    return { cause: null, error: 'not_found' }
  }

  const eligibilityError = getCauseDonationEligibilityError(matched, now)
  if (eligibilityError) {
    return { cause: matched, error: eligibilityError }
  }

  return { cause: matched, error: null }
}

/**
 * Resolves a valid positive numeric causeId from a Campaign object without falling back to 1.
 */
export function resolveNumericCauseId(
  campaign?: Pick<Campaign, 'id' | 'causeId'> | null
): number | null {
  if (!campaign) return null
  if (typeof campaign.causeId === 'number' && Number.isInteger(campaign.causeId) && campaign.causeId > 0) {
    return campaign.causeId
  }
  const parsed = Number(campaign.id)
  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed
  }
  return null
}
