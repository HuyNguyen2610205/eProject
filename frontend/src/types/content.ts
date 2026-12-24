import type { PagedResponse } from './admin'

export type QueryInboxStatus = 'pending' | 'answered' | 'resolved'

export interface QueryInboxParams {
  page: number
  search?: string
  status?: QueryInboxStatus
}

export interface QueryInboxPage extends PagedResponse<QueryResponse> {
  pendingCount: number
  answeredCount: number
  resolvedCount: number
}

export interface Ngo {
  id: number
  name: string
  description?: string | null
  logoUrl?: string | null
  website?: string | null
  contactEmail?: string | null
  phone?: string | null
  address?: string | null
  isActive: boolean
  displayOrder: number
  causes?: Array<{ causeId: number; name: string; slug: string }>
  totalProgrammesCount: number
}

export interface Programme {
  id: number
  ngoId: number
  ngoName: string
  ngoLogoUrl?: string | null
  title: string
  description?: string | null
  category: string
  location?: string | null
  startDate: string
  endDate?: string | null
  imageUrl?: string | null
  status: string
  isFeatured: boolean
  registrationsCount: number
}

export interface ContactQueryRequest {
  fullName: string
  email: string
  subject: string
  message: string
}

/** Một lượt trả lời của admin cho câu hỏi Help Centre */
export interface QueryReply {
  id: number
  queryId: number
  responderUserId: string
  replyMessage: string
  createdAt: string
}

export interface QueryStatusHistory {
  id: number
  queryId: number
  fromStatus?: string | null
  toStatus: string
  actorUserId?: string | null
  reason?: string | null
  createdAt: string
}

/** Câu hỏi gửi lên Help Centre (FR-06, FR-11, FR-24) */
export interface QueryResponse {
  id: number
  userId?: string | null
  fullName: string
  email: string
  phone?: string | null
  subject: string
  message: string
  status: string
  createdAt: string
  resolvedAt?: string | null
  replies: QueryReply[]
  statusHistories?: QueryStatusHistory[]
}

/** Body trả lời câu hỏi Help Centre */
export interface ReplyQueryRequest {
  replyMessage: string
  markAsResolved?: boolean
}

/** Đối tác tài trợ (FR-05) */
export interface Partner {
  id: number
  name: string
  logoUrl: string
  website?: string | null
  description?: string | null
  displayOrder: number
  isActive: boolean
  createdAt: string
}

/** Body tạo / cập nhật đối tác */
export interface PartnerRequest {
  name: string
  logoUrl: string
  website?: string | null
  description?: string | null
  displayOrder: number
  isActive: boolean
}

/** Ảnh trong thư viện Gallery (FR-12) */
export interface GalleryItem {
  id: number
  programmeId?: number | null
  programmeTitle?: string | null
  title: string
  imageUrl: string
  caption?: string | null
  displayOrder: number
  createdAt: string
}

/** Body thêm ảnh mới vào Gallery */
export interface GalleryRequest {
  programmeId?: number | null
  title: string
  imageUrl: string
  caption?: string | null
  displayOrder: number
}

/** Trang con About Us quản lý bằng CMS (FR-04) */
export interface AboutPageContent {
  id: number
  slug: string
  title: string
  content: string
  bannerUrl?: string | null
  isPublished: boolean
  updatedAt: string
}

/** Body cập nhật trang About CMS */
export interface AboutPageUpdateRequest {
  title: string
  content: string
  bannerUrl?: string | null
  isPublished: boolean
}

/** Đăng ký tham gia chương trình của user (FR-20) */
export interface RegisterProgrammeRequest {
  fullName: string
  email?: string
  phone?: string | null
  motivation?: string | null
}

export interface ProgrammeRegistration {
  id: number
  programmeId: number
  programmeTitle: string
  userId?: string | null
  fullName: string
  email: string
  phone?: string | null
  motivation?: string | null
  status: string
  registeredAt: string
  reviewedBy?: string | null
  reviewedAt?: string | null
  rejectionReason?: string | null
}

/** Body tạo / cập nhật chương trình sự kiện (FR-10) */
export interface ProgrammeRequest {
  ngoId: number
  title: string
  description?: string | null
  category?: string | null
  location?: string | null
  startDate: string
  endDate: string
  imageUrl?: string | null
  status: string
  isFeatured: boolean
}

/** Body tạo / cập nhật tổ chức NGO (FR-09) */
export interface NgoRequest {
  name: string
  description?: string | null
  logoUrl?: string | null
  website?: string | null
  contactEmail?: string | null
  phone?: string | null
  address?: string | null
  isActive: boolean
  displayOrder: number
  causeIds?: number[]
}
