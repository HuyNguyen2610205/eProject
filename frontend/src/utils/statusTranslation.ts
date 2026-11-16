import type { TFunction } from 'i18next'

export function getLocalizedStatus(status: string | undefined | null, t: TFunction): string {
  if (!status) return ''

  const normalized = status.toUpperCase().replace(/\s+/g, '_')
  const statusKeys: Record<string, string> = {
    ACTIVE: 'admin.status.active',
    PENDING: 'admin.status.pending',
    PENDING_APPROVAL: 'admin.status.pending',
    PENDING_REVIEW: 'admin.status.underReview',
    UNDER_REVIEW: 'admin.status.underReview',
    APPROVED: 'admin.status.approved',
    REJECTED: 'admin.status.rejected',
    DRAFT: 'admin.status.draft',
    COMPLETED: 'admin.status.completed',
    ON_LEAVE: 'admin.status.onLeave',
    ARCHIVED: 'admin.status.archived',
    LOCKED: 'admin.status.locked',
    VERIFIED: 'admin.status.verified',
    REFUNDED: 'admin.status.refunded',
    NEW: 'admin.status.new',
    IN_PROGRESS: 'admin.status.inProgress',
    RESOLVED: 'admin.status.resolved',
    CLOSED: 'admin.status.closed',
  }

  const key = statusKeys[normalized]
  if (key) {
    return t(key, { defaultValue: status })
  }

  return status
}
