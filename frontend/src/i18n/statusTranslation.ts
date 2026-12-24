import type { TFunction } from 'i18next'

export function donationStatusLabel(status: string, t: TFunction): string {
  return t([`common:donationStatus.${status}`, 'common:donationStatus.unknown'])
}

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

export function programmeStatusLabel(status: string, t: TFunction): string {
  return t([`common:programmeStatus.${status}`, 'common:programmeStatus.unknown'])
}

export function registrationStatusLabel(status: string | null | undefined, t: TFunction): string {
  return t([`common:registrationStatus.${status || 'Pending'}`, 'common:registrationStatus.unknown'])
}
