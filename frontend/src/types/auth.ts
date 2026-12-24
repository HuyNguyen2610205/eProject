import { UserProfile } from './user'

export interface AuthTokens {
  accessToken: string
  accessTokenExpiresAt?: string
  refreshTokenExpiresAt?: string
  csrfToken?: string | null
}

export interface AuthResponseData extends UserProfile, AuthTokens {}

export interface RegisterResponseData {
  userId: string
  email: string
  fullName: string
  emailConfirmed: boolean
  requiresEmailVerification: boolean
}

export type LoginCredentials = { demoRole: 'user' | 'philanthropist' | 'admin' } | {
  rememberMe?: boolean
  email: string
  password: string
}

export interface RegisterCredentials {
  email: string
  password: string
  fullName: string
  confirmPassword?: string
}

export interface RefreshTokenRequest {
  accessToken?: string
}

export interface LogoutRequest {
  refreshToken?: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ForgotPasswordResponseData {
  message?: string
}

export interface ResetPasswordRequest {
  email: string
  token: string
  newPassword: string
  confirmNewPassword: string
}

export interface VerifyEmailRequest {
  userId: string
  token: string
}

export interface ResendVerificationEmailRequest {
  email: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmNewPassword: string
}

export interface UpdateProfileRequest {
  fullName: string
  phoneNumber?: string
  occupation?: string
  avatarUrl?: string
}

export type AppRole = 'User' | 'Philanthropist' | 'Admin'

export const ROLES = {
  USER: 'User',
  PHILANTHROPIST: 'Philanthropist',
  ADMIN: 'Admin',
} as const
