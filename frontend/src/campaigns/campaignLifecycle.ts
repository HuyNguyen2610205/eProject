import type { CampaignStatus, CampaignStatusAction, Cause } from '@/types/donation'

export const campaignStatuses = ['ACTIVE', 'DRAFT', 'PAUSED', 'COMPLETED', 'ARCHIVED'] as const

export const campaignStatusLabels: Record<CampaignStatus, string> = {
  DRAFT: 'Bản nháp',
  ACTIVE: 'Đang hoạt động',
  PAUSED: 'Tạm dừng',
  COMPLETED: 'Đã kết thúc',
  ARCHIVED: 'Đã lưu trữ',
}

export const campaignActionLabels: Record<CampaignStatusAction, string> = {
  publish: 'Công bố',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  complete: 'Kết thúc',
  archive: 'Lưu trữ',
  restore: 'Khôi phục',
  delete: 'Xóa',
  approve: 'Duyệt',
  reject: 'Từ chối',
}

export function getCampaignStatus(cause: Cause): CampaignStatus {
  if (cause.status) return cause.status
  if (cause.isArchived) return 'ARCHIVED'
  if (cause.approvalStatus && cause.approvalStatus !== 'Approved') return 'DRAFT'
  return cause.isActive ? 'ACTIVE' : 'PAUSED'
}
