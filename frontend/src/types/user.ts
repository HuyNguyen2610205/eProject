export interface UserProfile {
  userId: string
  id?: string
  email: string
  fullName: string
  phoneNumber?: string | null
  avatarUrl?: string | null
  occupation?: string | null
  emailConfirmed?: boolean
  roles: string[]
  permissions: string[]
  createdAt?: string
  updatedAt?: string
}
